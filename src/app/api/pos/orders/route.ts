import type { NextRequest } from 'next/server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { createOrderCore } from '@/features/pos/data/create-order';
import { orderSchema } from '@/features/pos/schemas/order.schema';
import { fail, ok } from '@/lib/api-response';

/**
 * Session-authenticated (not API-key) plain REST endpoint — same cookie
 * guard every dashboard page uses, not the /api/v1 ApiKey scheme. Exists
 * specifically so the offline order queue (src/features/pos/offline/
 * order-queue.ts) has something to `fetch()` when flushing: a Server Action
 * submission can't be replayed from a service worker/background sync the
 * way a plain POST can. Shares createOrderCore with the `createOrder`
 * server action (order.action.ts) so an order created this way is validated
 * and persisted identically either way.
 */
export async function POST(request: NextRequest) {
  const organizationId = await requireActiveOrganizationId();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('BAD_REQUEST', 'Malformed JSON body', undefined, 400);
  }

  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return fail('BAD_REQUEST', 'Invalid order payload', parsed.error.flatten().fieldErrors, 400);
  }

  const result = await createOrderCore(organizationId, parsed.data);
  if (!result.success) {
    return fail('ORDER_CREATE_FAILED', result.error ?? 'Failed to create order', undefined, 400);
  }

  return ok({ orderId: result.orderId }, { status: 201 });
}
