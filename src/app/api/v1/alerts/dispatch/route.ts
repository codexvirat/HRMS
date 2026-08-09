import type { NextRequest } from 'next/server';

import { hashApiKey } from '@/features/admin/data/api-key-hash';
import { sendSystemAlertEmails } from '@/features/admin/actions/alert-email.action';
import { prisma } from '@/core/infrastructure/db/prisma';
import { fail, ok } from '@/lib/api-response';

/**
 * API-key-authenticated (same ApiKey mechanism as /api/v1/ping and
 * /api/v1/iot/events) endpoint for an external scheduler (Vercel Cron,
 * GitHub Actions cron, a plain OS crontab hitting curl) to trigger this
 * org's low-stock/overdue-invoice alert emails on whatever cadence the
 * operator wants — this app has no built-in job scheduler, so real
 * automation has to come from outside it, same as any serverless Next.js
 * deployment. No dedup here: call it once a day, not once a minute.
 *
 * Usage: `curl -X POST -H "Authorization: Bearer hrms_live_..." \
 *   https://<host>/api/v1/alerts/dispatch`
 */
export async function POST(request: NextRequest) {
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
    include: { organization: { select: { id: true, status: true } } },
  });

  if (!apiKey || apiKey.revokedAt) {
    return fail('UNAUTHORIZED', 'Invalid or revoked API key', undefined, 401);
  }
  if (apiKey.organization.status === 'SUSPENDED' || apiKey.organization.status === 'CANCELLED') {
    return fail('FORBIDDEN', 'This organization is not active', undefined, 403);
  }

  await prisma.apiKey
    .update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);

  const result = await sendSystemAlertEmails(apiKey.organization.id);
  if (!result.success) {
    return fail('ALERT_DISPATCH_FAILED', result.error ?? 'Failed to send alerts', undefined, 400);
  }

  return ok({ sentCount: result.sentCount });
}
