import type { NextRequest } from 'next/server';

import { getActiveOrganizationIdForApi } from '@/core/infrastructure/auth/session';
import { recordBill } from '@/features/pos/data/record-bill';
import { billSyncSchema } from '@/features/pos/schemas/bill.schema';
import { fail, ok } from '@/lib/api-response';

/**
 * Sync endpoint for bills issued on a billing device (online or offline).
 * Idempotent on clientId. 4xx = the bill is definitively rejected (the
 * device keeps it and flags it for review); 5xx / network = retry later.
 */
export async function POST(request: NextRequest) {
  const organizationId = await getActiveOrganizationIdForApi();
  if (!organizationId) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);

  const parsed = billSyncSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail('BAD_REQUEST', 'Invalid bill payload', parsed.error.flatten(), 400);
  }

  const result = await recordBill(organizationId, parsed.data);
  if (!result.ok) {
    return fail(result.code, result.error, undefined, result.code === 'CONFLICT' ? 409 : 422);
  }
  return ok(
    { orderId: result.orderId, duplicate: result.duplicate },
    { status: result.duplicate ? 200 : 201 },
  );
}
