import type { NextRequest } from 'next/server';

import { getActiveOrganizationIdForApi } from '@/core/infrastructure/auth/session';
import { listOpenRunningOrders, pushRunningOrders } from '@/features/pos/data/running-orders';
import { runningOrdersPushSchema } from '@/features/pos/schemas/bill.schema';
import { fail, ok } from '@/lib/api-response';

/** Open running orders across all counters. */
export async function GET() {
  const organizationId = await getActiveOrganizationIdForApi();
  if (!organizationId) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);
  return ok(await listOpenRunningOrders(organizationId), {
    headers: { 'Cache-Control': 'no-store' },
  });
}

/** A counter pushes its changed running orders (newest edit wins). */
export async function POST(request: NextRequest) {
  const organizationId = await getActiveOrganizationIdForApi();
  if (!organizationId) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);
  const parsed = runningOrdersPushSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail('BAD_REQUEST', 'Invalid running orders', parsed.error.flatten(), 400);
  }
  return ok(await pushRunningOrders(organizationId, parsed.data.orders));
}
