'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { warehouseSchema } from '../schemas/warehouse.schema';
import type { ActionResult } from './action-result';

export async function createWarehouse(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = warehouseSchema.safeParse({
    name: formData.get('name'),
    location: formData.get('location') ?? '',
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.warehouse.findFirst({
    where: { organizationId, name: parsed.data.name },
  });
  if (existing) {
    return { success: false, error: 'A warehouse with this name already exists.' };
  }

  await prisma.warehouse.create({
    data: { organizationId, name: parsed.data.name, location: parsed.data.location || null },
  });

  revalidatePath('/inventory/warehouses');
  return { success: true };
}

export async function deleteWarehouse(warehouseId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const warehouse = await prisma.warehouse.findFirst({
    where: { id: warehouseId, organizationId },
  });
  if (!warehouse) {
    return { success: false, error: 'Warehouse not found.' };
  }

  const stockCount = await prisma.stockLevel.count({
    where: { warehouseId, quantity: { not: 0 } },
  });
  if (stockCount > 0) {
    return { success: false, error: 'This warehouse still holds stock and cannot be deleted.' };
  }

  await prisma.warehouse.delete({ where: { id: warehouseId } });
  revalidatePath('/inventory/warehouses');
  return { success: true };
}
