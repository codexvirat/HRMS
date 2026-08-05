'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { unitOfMeasureSchema } from '../schemas/unit.schema';
import type { ActionResult } from './action-result';

export async function createUnitOfMeasure(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = unitOfMeasureSchema.safeParse({
    name: formData.get('name'),
    symbol: formData.get('symbol'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.unitOfMeasure.findFirst({
    where: { organizationId, name: parsed.data.name },
  });
  if (existing) {
    return { success: false, error: 'A unit with this name already exists.' };
  }

  await prisma.unitOfMeasure.create({
    data: { organizationId, name: parsed.data.name, symbol: parsed.data.symbol },
  });

  revalidatePath('/inventory/categories');
  return { success: true };
}

export async function deleteUnitOfMeasure(unitId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const unit = await prisma.unitOfMeasure.findFirst({ where: { id: unitId, organizationId } });
  if (!unit) {
    return { success: false, error: 'Unit not found.' };
  }

  const inUse = await prisma.inventoryItem.count({ where: { unitId } });
  if (inUse > 0) {
    return {
      success: false,
      error: 'This unit is used by one or more items and cannot be deleted.',
    };
  }

  await prisma.unitOfMeasure.delete({ where: { id: unitId } });
  revalidatePath('/inventory/categories');
  return { success: true };
}
