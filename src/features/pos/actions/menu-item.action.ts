'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { menuItemSchema } from '../schemas/menu-item.schema';
import type { ActionResult } from './action-result';

export async function createMenuItem(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = menuItemSchema.safeParse({
    categoryId: formData.get('categoryId'),
    name: formData.get('name'),
    description: formData.get('description'),
    price: formData.get('price'),
    shortCode: formData.get('shortCode') ?? '',
    gstRatePercent: formData.get('gstRatePercent') ?? '',
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (parsed.data.shortCode) {
    const taken = await prisma.posMenuItem.findFirst({
      where: { organizationId, shortCode: parsed.data.shortCode },
      select: { id: true },
    });
    if (taken) {
      return {
        success: false,
        error: 'That short code is already used by another item.',
        fieldErrors: { shortCode: ['Already used by another item.'] },
      };
    }
  }

  await prisma.posMenuItem.create({
    data: {
      organizationId,
      categoryId: parsed.data.categoryId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      price: parsed.data.price,
      shortCode: parsed.data.shortCode || null,
      gstRatePercent: parsed.data.gstRatePercent,
    },
  });

  revalidatePath('/pos/menu');
  return { success: true };
}

export async function toggleMenuItemAvailability(
  menuItemId: string,
  isAvailable: boolean,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const item = await prisma.posMenuItem.findFirst({
    where: { id: menuItemId, organizationId },
  });
  if (!item) {
    return { success: false, error: 'Menu item not found.' };
  }

  await prisma.posMenuItem.update({ where: { id: menuItemId }, data: { isAvailable } });
  revalidatePath('/pos/menu');
  return { success: true };
}

export async function deleteMenuItem(menuItemId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const item = await prisma.posMenuItem.findFirst({
    where: { id: menuItemId, organizationId },
  });
  if (!item) {
    return { success: false, error: 'Menu item not found.' };
  }

  const orderItemCount = await prisma.posOrderItem.count({ where: { menuItemId } });
  if (orderItemCount > 0) {
    return {
      success: false,
      error:
        'This item has been ordered before and cannot be deleted. Mark it unavailable instead.',
    };
  }

  await prisma.posMenuItem.delete({ where: { id: menuItemId } });
  revalidatePath('/pos/menu');
  return { success: true };
}
