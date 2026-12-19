import type { NextRequest } from 'next/server';

import { reconcileAiosell } from '@/features/integrations/channel-manager/aiosell/aiosell.reconcile';
import { authenticateCronRequest } from '@/features/integrations/channel-manager/cron-auth';
import { fail, ok } from '@/lib/api-response';

export const maxDuration = 300;

/**
 * Hourly reconciliation: fetches reservations from Aiosell (next 30 days of
 * check-ins + last 2 days of bookings), creates any the webhook missed
 * through the same code path, applies missed cancellations, and flags any
 * other mismatch as "Needs attention". API-key authenticated.
 *
 * Usage: `curl -X POST -H "Authorization: Bearer hrms_live_..." \
 *   https://<host>/api/v1/channel/aiosell/reconcile`
 */
export async function POST(request: NextRequest) {
  const auth = await authenticateCronRequest(request);
  if ('response' in auth) return auth.response;

  const summary = await reconcileAiosell(auth.organizationId);
  if (!summary.configured) {
    return fail(
      'NOT_CONFIGURED',
      'No connected Aiosell channel for this organization',
      undefined,
      400,
    );
  }
  return ok(summary);
}
