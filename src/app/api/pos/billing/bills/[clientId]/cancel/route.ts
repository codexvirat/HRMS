import type { NextRequest } from 'next/server';

import { getApiSession } from '@/core/infrastructure/auth/session';
import { cancelBill } from '@/features/pos/data/cancel-bill';
import { cancelBillSchema } from '@/features/pos/schemas/bill.schema';
import { fail, ok } from '@/lib/api-response';

/** Cancels a synced bill (owner/admin/manager). Idempotent. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> },
) {
  const session = await getApiSession();
  if (!session) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);

  const parsed = cancelBillSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail('BAD_REQUEST', 'Invalid cancellation', parsed.error.flatten(), 400);
  }
  const { clientId } = await params;
  const result = await cancelBill(session.organizationId, clientId, parsed.data, {
    name: session.userName,
    role: session.role,
  });
  if (!result.ok) {
    const status = result.code === 'FORBIDDEN' ? 403 : result.code === 'NOT_FOUND' ? 404 : 422;
    return fail(result.code, result.error, undefined, status);
  }
  return ok({ orderId: result.orderId, duplicate: result.duplicate });
}
