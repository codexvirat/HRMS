'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { createOrderCore } from '../data/create-order';
import { addOrderItemSchema } from '../schemas/order-item.schema';
import { orderSchema } from '../schemas/order.schema';
import type { ActionResult } from './action-result';

export interface CreateOrderResult extends ActionResult {
  orderId?: string;
}

export async function createOrder(
  _prev: CreateOrderResult | null,
  formData: FormData,
): Promise<CreateOrderResult> {
  const organizationId = await requireActiveOrganizationId();

  // customerName/customerPhone/deliveryAddress aren't rendered at all for
  // DINE_IN orders, so FormData.get() returns null (not undefined) for
  // them — coerce to '' since the schema's .optional() only accepts
  // undefined, not null.
  const parsed = orderSchema.safeParse({
    type: formData.get('type'),
    tableIds: formData.getAll('tableIds'),
    customerName: formData.get('customerName') ?? '',
    customerPhone: formData.get('customerPhone') ?? '',
    deliveryAddress: formData.get('deliveryAddress') ?? '',
    notes: formData.get('notes') ?? '',
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const result = await createOrderCore(organizationId, parsed.data);
  if (!result.success) {
    return result;
  }

  revalidatePath('/pos/orders');
  revalidatePath('/pos/tables');
  return result;
}

export async function addOrderItem(
  orderId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = addOrderItemSchema.safeParse({
    menuItemId: formData.get('menuItemId'),
    quantity: formData.get('quantity'),
    // No notes field in AddOrderItemForm yet — formData.get() returns null,
    // which the schema's .optional() doesn't accept (only undefined does).
    notes: formData.get('notes') ?? '',
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const [order, menuItem] = await Promise.all([
    prisma.posOrder.findFirst({ where: { id: orderId, organizationId } }),
    prisma.posMenuItem.findFirst({ where: { id: parsed.data.menuItemId, organizationId } }),
  ]);
  if (!order || order.status !== 'OPEN') {
    return { success: false, error: 'Order not found or already closed.' };
  }
  if (!menuItem) {
    return { success: false, error: 'Menu item not found.' };
  }

  await prisma.posOrderItem.create({
    data: {
      orderId,
      menuItemId: menuItem.id,
      quantity: parsed.data.quantity,
      unitPrice: menuItem.price,
      notes: parsed.data.notes || null,
    },
  });

  revalidatePath(`/pos/orders/${orderId}`);
  revalidatePath('/pos/kitchen');
  return { success: true };
}

export async function removeOrderItem(orderId: string, orderItemId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const order = await prisma.posOrder.findFirst({ where: { id: orderId, organizationId } });
  if (!order || order.status !== 'OPEN') {
    return { success: false, error: 'Order not found or already closed.' };
  }

  await prisma.posOrderItem.delete({ where: { id: orderItemId } });
  revalidatePath(`/pos/orders/${orderId}`);
  revalidatePath('/pos/kitchen');
  return { success: true };
}

export async function cancelOrder(orderId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const order = await prisma.posOrder.findFirst({
    where: { id: orderId, organizationId },
    include: { tables: true },
  });
  if (!order) {
    return { success: false, error: 'Order not found.' };
  }
  if (order.status !== 'OPEN') {
    return { success: false, error: 'Only open orders can be cancelled.' };
  }

  await prisma.$transaction([
    prisma.posOrder.update({
      where: { id: orderId },
      data: { status: 'CANCELLED', closedAt: new Date() },
    }),
    ...(order.tables.length > 0
      ? [
          prisma.posTable.updateMany({
            where: { id: { in: order.tables.map((t) => t.tableId) } },
            data: { status: 'AVAILABLE' as const },
          }),
        ]
      : []),
  ]);

  revalidatePath(`/pos/orders/${orderId}`);
  revalidatePath('/pos/orders');
  revalidatePath('/pos/tables');
  return { success: true };
}
