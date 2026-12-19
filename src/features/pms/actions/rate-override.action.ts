'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { pushRatesForRange } from '@/features/integrations/channel-manager/sync';

import { addDays, toDateOnly } from '../data/stay-dates';

import { rateOverrideSchema } from '../schemas/rate-override.schema';
import type { ActionResult } from './action-result';

export async function createRateOverride(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = rateOverrideSchema.safeParse({
    roomTypeId: formData.get('roomTypeId'),
    date: formData.get('date'),
    rate: formData.get('rate'),
    reason: formData.get('reason'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.rateOverride.upsert({
    where: {
      roomTypeId_date: { roomTypeId: parsed.data.roomTypeId, date: new Date(parsed.data.date) },
    },
    update: { rate: parsed.data.rate, reason: parsed.data.reason || null },
    create: {
      organizationId,
      roomTypeId: parsed.data.roomTypeId,
      date: new Date(parsed.data.date),
      rate: parsed.data.rate,
      reason: parsed.data.reason || null,
    },
  });

  const date = toDateOnly(parsed.data.date);
  after(() => pushRatesForRange(organizationId, [parsed.data.roomTypeId], date, addDays(date, 1)));

  revalidatePath('/pms/rates');
  return { success: true };
}

export async function deleteRateOverride(rateOverrideId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const override = await prisma.rateOverride.findFirst({
    where: { id: rateOverrideId, organizationId },
  });
  if (!override) {
    return { success: false, error: 'Rate override not found.' };
  }

  await prisma.rateOverride.delete({ where: { id: rateOverrideId } });
  // The date falls back to the base rate — push that.
  after(() =>
    pushRatesForRange(
      organizationId,
      [override.roomTypeId],
      override.date,
      addDays(override.date, 1),
    ),
  );
  revalidatePath('/pms/rates');
  return { success: true };
}
