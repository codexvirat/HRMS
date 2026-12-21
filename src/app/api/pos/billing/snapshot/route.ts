import type { NextRequest } from 'next/server';

import { getApiSession } from '@/core/infrastructure/auth/session';
import { getBillingSnapshot } from '@/features/pos/data/billing-snapshot';
import { fail, ok } from '@/lib/api-response';

/**
 * Menu + org snapshot the billing screen caches in IndexedDB so it can bill
 * offline. `?deviceId=` adds that device's last synced bill sequence.
 */
export async function GET(request: NextRequest) {
  const session = await getApiSession();
  if (!session) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);

  const deviceId = request.nextUrl.searchParams.get('deviceId');
  const snapshot = await getBillingSnapshot(session.organizationId, deviceId, session.role);
  return ok(snapshot, { headers: { 'Cache-Control': 'no-store' } });
}
