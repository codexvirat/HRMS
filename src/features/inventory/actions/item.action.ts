'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { inventoryItemSchema } from '../schemas/item.schema';
import type { ActionResult } from './action-result';

export async function createInventoryItem(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = inventoryItemSchema.safeParse({
    categoryId: formData.get('categoryId'),
    unitId: formData.get('unitId'),
    sku: formData.get('sku'),
    name: formData.get('name'),
    reorderLevel: formData.get('reorderLevel') || 0,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.inventoryItem.findFirst({
    where: { organizationId, sku: parsed.data.sku },
  });
  if (existing) {
    return {
      success: false,
      error: 'An item with this SKU already exists.',
      fieldErrors: { sku: ['SKU already in use.'] },
    };
  }

  await prisma.inventoryItem.create({
    data: {
      organizationId,
      categoryId: parsed.data.categoryId,
      unitId: parsed.data.unitId,
      sku: parsed.data.sku,
      name: parsed.data.name,
      reorderLevel: parsed.data.reorderLevel,
    },
  });

  revalidatePath('/inventory/items');
  return { success: true };
}

export async function toggleInventoryItemActive(
  itemId: string,
  isActive: boolean,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const item = await prisma.inventoryItem.findFirst({ where: { id: itemId, organizationId } });
  if (!item) {
    return { success: false, error: 'Item not found.' };
  }

  await prisma.inventoryItem.update({ where: { id: itemId }, data: { isActive } });
  revalidatePath('/inventory/items');
  return { success: true };
}

export async function deleteInventoryItem(itemId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const item = await prisma.inventoryItem.findFirst({ where: { id: itemId, organizationId } });
  if (!item) {
    return { success: false, error: 'Item not found.' };
  }

  const ledgerCount = await prisma.stockLedgerEntry.count({ where: { itemId } });
  if (ledgerCount > 0) {
    return {
      success: false,
      error: 'This item has stock history and cannot be deleted. Mark it inactive instead.',
    };
  }

  await prisma.inventoryItem.delete({ where: { id: itemId } });
  revalidatePath('/inventory/items');
  return { success: true };
}
