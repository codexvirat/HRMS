import type { NextRequest } from 'next/server';

import { hashApiKey } from '@/features/admin/data/api-key-hash';
import { prisma } from '@/core/infrastructure/db/prisma';
import { fail, ok } from '@/lib/api-response';

/**
 * The first (and, for this phase, only) real route on the /api/v1 surface —
 * a demonstration that the ApiKey mechanism issued/managed under
 * /admin/api-keys actually authenticates a request end to end. Full
 * API-key-authenticated REST endpoints for every module are out of scope
 * for Phase 10 (Admin); this just proves the primitive works.
 *
 * Usage: `curl -H "Authorization: Bearer hrms_live_..." /api/v1/ping`
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return fail('UNAUTHORIZED', 'Missing or malformed Authorization header', undefined, 401);
  }

  const plaintextKey = authHeader.slice('Bearer '.length).trim();
  if (!plaintextKey) {
    return fail('UNAUTHORIZED', 'Missing API key', undefined, 401);
  }

  const keyHash = hashApiKey(plaintextKey);
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    include: { organization: { select: { id: true, name: true, status: true } } },
  });

  if (!apiKey || apiKey.revokedAt) {
    return fail('UNAUTHORIZED', 'Invalid or revoked API key', undefined, 401);
  }
  if (apiKey.organization.status === 'SUSPENDED' || apiKey.organization.status === 'CANCELLED') {
    return fail('FORBIDDEN', 'This organization is not active', undefined, 403);
  }

  // Best-effort — a failed write here shouldn't fail the request the key
  // was actually trying to make.
  await prisma.apiKey
    .update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);

  return ok({
    pong: true,
    organization: apiKey.organization.name,
    keyName: apiKey.name,
  });
}
