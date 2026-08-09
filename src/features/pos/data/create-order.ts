import { prisma } from '@/core/infrastructure/db/prisma';

import type { OrderInput } from '../schemas/order.schema';

export interface CreateOrderCoreResult {
  success: boolean;
  error?: string;
  orderId?: string;
}

/**
 * The actual order-creation logic, factored out of the `createOrder` server
 * action so it has a second, non-server-action call site: the offline-queue
 * flush POSTs to /api/pos/orders (see src/app/api/pos/orders/route.ts and
 * offline/order-queue.ts) reuse this exact function, so an order queued
 * while offline is validated and created identically to one submitted
 * online — no separate, divergent "offline" business logic to drift.
 */
export async function createOrderCore(
  organizationId: string,
  input: OrderInput,
): Promise<CreateOrderCoreResult> {
  if (input.type === 'DINE_IN') {
    const tables = await prisma.posTable.findMany({
      where: { id: { in: input.tableIds }, organizationId },
    });
    if (tables.length !== input.tableIds.length) {
      return { success: false, error: 'One or more selected tables were not found.' };
    }
    const unavailable = tables.filter((t) => t.status !== 'AVAILABLE');
    if (unavailable.length > 0) {
      return {
        success: false,
        error: `Table ${unavailable.map((t) => t.name).join(', ')} is not available.`,
      };
    }
  }

  const order = await prisma.posOrder.create({
    data: {
      organizationId,
      type: input.type,
      customerName: input.customerName || null,
      customerPhone: input.customerPhone || null,
      deliveryAddress: input.deliveryAddress || null,
      notes: input.notes || null,
      ...(input.type === 'DINE_IN'
        ? { tables: { create: input.tableIds.map((tableId) => ({ tableId })) } }
        : {}),
    },
  });

  if (input.type === 'DINE_IN') {
    await prisma.posTable.updateMany({
      where: { id: { in: input.tableIds } },
      data: { status: 'OCCUPIED' },
    });
  }

  return { success: true, orderId: order.id };
}
