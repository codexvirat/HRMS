'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { menuCategorySchema } from '../schemas/menu-category.schema';
import type { ActionResult } from './action-result';

export async function createMenuCategory(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = menuCategorySchema.safeParse({ name: formData.get('name') });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const count = await prisma.posMenuCategory.count({ where: { organizationId } });

  await prisma.posMenuCategory.create({
    data: { organizationId, name: parsed.data.name, sortOrder: count },
  });

  revalidatePath('/pos/menu');
  return { success: true };
}

export async function deleteMenuCategory(categoryId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const category = await prisma.posMenuCategory.findFirst({
    where: { id: categoryId, organizationId },
  });
  if (!category) {
    return { success: false, error: 'Category not found.' };
  }

  const itemCount = await prisma.posMenuItem.count({ where: { categoryId } });
  if (itemCount > 0) {
    return { success: false, error: 'Remove all items in this category before deleting it.' };
  }

  await prisma.posMenuCategory.delete({ where: { id: categoryId } });
  revalidatePath('/pos/menu');
  return { success: true };
}
