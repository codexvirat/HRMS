import type { NextRequest } from 'next/server';

import { authenticateCronRequest } from '@/features/integrations/channel-manager/cron-auth';
import { fullResync, getAiosellContext } from '@/features/integrations/channel-manager/sync';
import { fail, ok } from '@/lib/api-response';

// A 365-day push for every mapped room type can take a while (rate-limited chunks).
export const maxDuration = 300;

/**
 * Nightly full resync: pushes inventory and rates for every mapped room
 * type, today → +365 days, to Aiosell. Heals anything a failed real-time
 * push missed. API-key authenticated (same ApiKey as /api/v1/alerts/dispatch);
 * the app has no internal scheduler — call it from cron / GitHub Actions /
 * Vercel Cron once a night.
 *
 * Usage: `curl -X POST -H "Authorization: Bearer hrms_live_..." \
 *   https://<host>/api/v1/channel/aiosell/resync`
 */
export async function POST(request: NextRequest) {
  const auth = await authenticateCronRequest(request);
  if ('response' in auth) return auth.response;

  if (!(await getAiosellContext(auth.organizationId))) {
    return fail(
      'NOT_CONFIGURED',
      'No connected Aiosell channel for this organization',
      undefined,
      400,
    );
  }

  const { inventory, rates } = await fullResync(auth.organizationId);
  const success = (inventory?.success ?? true) && (rates?.success ?? true);
  if (!success) {
    return fail(
      'RESYNC_FAILED',
      [inventory?.error, rates?.error].filter(Boolean).join('; ') || 'Resync failed',
      undefined,
      502,
    );
  }
  return ok({ inventoryPushed: Boolean(inventory), ratesPushed: Boolean(rates) });
}
