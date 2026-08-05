'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { taxRateSchema } from '../schemas/tax-rate.schema';
import type { ActionResult } from './action-result';

export async function createTaxRate(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = taxRateSchema.safeParse({
    name: formData.get('name'),
    ratePercent: formData.get('ratePercent'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.taxRate.findFirst({
    where: { organizationId, name: parsed.data.name },
  });
  if (existing) {
    return { success: false, error: 'A tax rate with this name already exists.' };
  }

  await prisma.taxRate.create({ data: { organizationId, ...parsed.data } });
  revalidatePath('/finance/tax-rates');
  return { success: true };
}

export async function deleteTaxRate(taxRateId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const taxRate = await prisma.taxRate.findFirst({ where: { id: taxRateId, organizationId } });
  if (!taxRate) {
    return { success: false, error: 'Tax rate not found.' };
  }

  const inUse = await prisma.expense.count({ where: { taxRateId } });
  if (inUse > 0) {
    return { success: false, error: 'This tax rate is used by an expense and cannot be deleted.' };
  }

  await prisma.taxRate.delete({ where: { id: taxRateId } });
  revalidatePath('/finance/tax-rates');
  return { success: true };
}
