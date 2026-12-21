import type { NextRequest } from 'next/server';

import { getActiveOrganizationIdForApi } from '@/core/infrastructure/auth/session';
import { getBillingSnapshot } from '@/features/pos/data/billing-snapshot';
import { fail, ok } from '@/lib/api-response';

/**
 * Menu + org snapshot the billing screen caches in IndexedDB so it can bill
 * offline. `?deviceId=` adds that device's last synced bill sequence.
 */
export async function GET(request: NextRequest) {
  const organizationId = await getActiveOrganizationIdForApi();
  if (!organizationId) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);

  const deviceId = request.nextUrl.searchParams.get('deviceId');
  const snapshot = await getBillingSnapshot(organizationId, deviceId);
  return ok(snapshot, { headers: { 'Cache-Control': 'no-store' } });
}
