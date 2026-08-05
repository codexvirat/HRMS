'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { inventoryCategorySchema } from '../schemas/category.schema';
import type { ActionResult } from './action-result';

export async function createInventoryCategory(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = inventoryCategorySchema.safeParse({ name: formData.get('name') });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.inventoryCategory.findFirst({
    where: { organizationId, name: parsed.data.name },
  });
  if (existing) {
    return { success: false, error: 'A category with this name already exists.' };
  }

  await prisma.inventoryCategory.create({ data: { organizationId, name: parsed.data.name } });
  revalidatePath('/inventory/categories');
  return { success: true };
}

export async function deleteInventoryCategory(categoryId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const category = await prisma.inventoryCategory.findFirst({
    where: { id: categoryId, organizationId },
  });
  if (!category) {
    return { success: false, error: 'Category not found.' };
  }

  const inUse = await prisma.inventoryItem.count({ where: { categoryId } });
  if (inUse > 0) {
    return {
      success: false,
      error: 'This category has items assigned to it and cannot be deleted.',
    };
  }

  await prisma.inventoryCategory.delete({ where: { id: categoryId } });
  revalidatePath('/inventory/categories');
  return { success: true };
}
