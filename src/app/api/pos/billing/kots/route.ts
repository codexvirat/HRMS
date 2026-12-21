import type { NextRequest } from 'next/server';

import { getActiveOrganizationIdForApi } from '@/core/infrastructure/auth/session';
import { recordKots } from '@/features/pos/data/running-orders';
import { kotsPushSchema } from '@/features/pos/schemas/bill.schema';
import { fail, ok } from '@/lib/api-response';

/** KOT tickets from a counter, for the kitchen display. Idempotent. */
export async function POST(request: NextRequest) {
  const organizationId = await getActiveOrganizationIdForApi();
  if (!organizationId) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);
  const parsed = kotsPushSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail('BAD_REQUEST', 'Invalid KOTs', parsed.error.flatten(), 400);
  return ok(await recordKots(organizationId, parsed.data.kots));
}
