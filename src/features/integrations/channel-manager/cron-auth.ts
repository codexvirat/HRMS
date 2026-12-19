import type { NextRequest } from 'next/server';

import { prisma } from '@/core/infrastructure/db/prisma';
import { hashApiKey } from '@/features/admin/data/api-key-hash';
import { fail } from '@/lib/api-response';

/**
 * Same ApiKey bearer auth as /api/v1/alerts/dispatch, for the channel-manager
 * cron endpoints an external scheduler calls. Returns the org id, or the
 * error response to send back.
 */
export async function authenticateCronRequest(
  request: NextRequest,
): Promise<{ organizationId: string } | { response: ReturnType<typeof fail> }> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return {
      response: fail('UNAUTHORIZED', 'Missing or malformed Authorization header', undefined, 401),
    };
  }

  const plaintextKey = authHeader.slice('Bearer '.length).trim();
  if (!plaintextKey) {
    return { response: fail('UNAUTHORIZED', 'Missing API key', undefined, 401) };
  }

  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(plaintextKey) },
    include: { organization: { select: { id: true, status: true } } },
  });
  if (!apiKey || apiKey.revokedAt) {
    return { response: fail('UNAUTHORIZED', 'Invalid or revoked API key', undefined, 401) };
  }
  if (apiKey.organization.status === 'SUSPENDED' || apiKey.organization.status === 'CANCELLED') {
    return { response: fail('FORBIDDEN', 'This organization is not active', undefined, 403) };
  }

  await prisma.apiKey
    .update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);

  return { organizationId: apiKey.organization.id };
}
