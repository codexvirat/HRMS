'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import type { ActionResult } from './action-result';

const NEXT_STATUS = {
  PENDING: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
} as const;

export async function advanceOrderItemStatus(orderItemId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const item = await prisma.posOrderItem.findFirst({
    where: { id: orderItemId, order: { organizationId } },
  });
  if (!item) {
    return { success: false, error: 'Item not found.' };
  }

  const next = NEXT_STATUS[item.status as keyof typeof NEXT_STATUS];
  if (!next) {
    return { success: false, error: 'This item is already served.' };
  }

  await prisma.posOrderItem.update({ where: { id: orderItemId }, data: { status: next } });

  revalidatePath('/pos/kitchen');
  revalidatePath(`/pos/orders/${item.orderId}`);
  return { success: true };
}

const NEXT_KOT_STATUS = {
  PENDING: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
} as const;

/** Kitchen display: moves a KOT ticket to its next status (Start → Ready → Served). */
export async function advanceKotStatus(kotId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const kot = await prisma.posKot.findFirst({ where: { id: kotId, organizationId } });
  if (!kot) return { success: false, error: 'Ticket not found.' };
  const next = NEXT_KOT_STATUS[kot.status as keyof typeof NEXT_KOT_STATUS];
  if (!next) return { success: false, error: 'Already served.' };
  await prisma.posKot.update({ where: { id: kotId }, data: { status: next } });
  revalidatePath('/pos/kitchen');
  return { success: true };
}
