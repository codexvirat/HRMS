import type { NextRequest } from 'next/server';

import { getApiSession } from '@/core/infrastructure/auth/session';
import { recordShiftClose } from '@/features/pos/data/cancel-bill';
import { shiftCloseSchema } from '@/features/pos/schemas/bill.schema';
import { fail, ok } from '@/lib/api-response';

/** Syncs a counter's day-end close. Idempotent on clientId. */
export async function POST(request: NextRequest) {
  const session = await getApiSession();
  if (!session) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);

  const parsed = shiftCloseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail('BAD_REQUEST', 'Invalid shift close', parsed.error.flatten(), 400);
  }
  const result = await recordShiftClose(session.organizationId, parsed.data, {
    name: session.userName,
  });
  if (!result.ok) return fail(result.code, result.error, undefined, 422);
  return ok(
    { id: result.id, duplicate: result.duplicate },
    { status: result.duplicate ? 200 : 201 },
  );
}
