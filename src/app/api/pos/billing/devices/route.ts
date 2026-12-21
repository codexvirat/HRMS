import type { NextRequest } from 'next/server';

import { getActiveOrganizationIdForApi } from '@/core/infrastructure/auth/session';
import { registerBillingDevice } from '@/features/pos/data/billing-snapshot';
import { registerDeviceSchema } from '@/features/pos/schemas/bill.schema';
import { fail, ok } from '@/lib/api-response';

/** Registers this browser as a billing counter (needs to be online once). */
export async function POST(request: NextRequest) {
  const organizationId = await getActiveOrganizationIdForApi();
  if (!organizationId) return fail('UNAUTHORIZED', 'Not signed in', undefined, 401);

  const parsed = registerDeviceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail('BAD_REQUEST', 'Invalid device name', parsed.error.flatten().fieldErrors, 400);
  }
  const device = await registerBillingDevice(organizationId, parsed.data.name);
  return ok(device, { status: 201 });
}
