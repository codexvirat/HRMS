'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';

import { stockAdjustmentSchema } from '../schemas/stock-adjustment.schema';
import type { ActionResult } from './action-result';

/**
 * Records a manual stock correction (wastage, damage, expiry write-off, or
 * a free-form correction in either direction). Decreases are validated
 * against current stock before anything is written; increases have no
 * upper bound to check.
 */
export async function createStockAdjustment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  let rawLines: unknown;
  try {
    rawLines = JSON.parse(String(formData.get('linesJson') || '[]'));
  } catch {
    return { success: false, error: 'Invalid line items.' };
  }

  const parsed = stockAdjustmentSchema.safeParse({
    warehouseId: formData.get('warehouseId'),
    reason: formData.get('reason'),
    direction: formData.get('direction'),
    notes: formData.get('notes') ?? '',
    lines: rawLines,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const warehouse = await prisma.warehouse.findFirst({
    where: { id: parsed.data.warehouseId, organizationId },
  });
  if (!warehouse) {
    return { success: false, error: 'Warehouse not found.' };
  }

  const itemIds = [...new Set(parsed.data.lines.map((line) => line.itemId))];
  const items = await prisma.inventoryItem.findMany({
    where: { id: { in: itemIds }, organizationId },
  });
  if (items.length !== itemIds.length) {
    return { success: false, error: 'One or more selected items were not found.' };
  }

  const levels = await prisma.stockLevel.findMany({
    where: { itemId: { in: itemIds }, warehouseId: parsed.data.warehouseId },
  });
  const qtyByItem = new Map(levels.map((l) => [l.itemId, Number(l.quantity)]));
  const avgCostByItem = new Map(levels.map((l) => [l.itemId, Number(l.avgCost)]));

  if (parsed.data.direction === 'DECREASE') {
    const requestedByItem = new Map<string, number>();
    for (const line of parsed.data.lines) {
      requestedByItem.set(line.itemId, (requestedByItem.get(line.itemId) ?? 0) + line.quantity);
    }
    for (const [itemId, requestedQty] of requestedByItem) {
      const available = qtyByItem.get(itemId) ?? 0;
      if (requestedQty > available) {
        const item = items.find((i) => i.id === itemId);
        return {
          success: false,
          error: `Not enough stock of "${item?.name ?? itemId}" to remove (have ${available}, need ${requestedQty}).`,
        };
      }
    }
  }

  const adjustment = await prisma.stockAdjustment.create({
    data: {
      organizationId,
      warehouseId: parsed.data.warehouseId,
      reason: parsed.data.reason,
      notes: parsed.data.notes || null,
      items: {
        create: parsed.data.lines.map((line) => ({ itemId: line.itemId, quantity: line.quantity })),
      },
    },
  });

  const operations: Prisma.PrismaPromise<unknown>[] = [];
  const running = new Map(qtyByItem);

  for (const line of parsed.data.lines) {
    const signedQty = parsed.data.direction === 'DECREASE' ? -line.quantity : line.quantity;
    const newQty = (running.get(line.itemId) ?? 0) + signedQty;
    running.set(line.itemId, newQty);

    operations.push(
      prisma.stockLedgerEntry.create({
        data: {
          organizationId,
          itemId: line.itemId,
          warehouseId: parsed.data.warehouseId,
          type: parsed.data.direction === 'DECREASE' ? 'OUT' : 'IN',
          quantity: line.quantity,
          refType: 'STOCK_ADJUSTMENT',
          refId: adjustment.id,
          balanceAfter: newQty,
        },
      }),
      prisma.stockLevel.upsert({
        where: {
          itemId_warehouseId: { itemId: line.itemId, warehouseId: parsed.data.warehouseId },
        },
        create: {
          itemId: line.itemId,
          warehouseId: parsed.data.warehouseId,
          quantity: newQty,
          avgCost: avgCostByItem.get(line.itemId) ?? 0,
        },
        update: { quantity: newQty },
      }),
    );
  }

  await prisma.$transaction(operations);

  revalidatePath('/inventory/adjustments');
  revalidatePath('/inventory/items');
  revalidatePath('/inventory');
  return { success: true };
}
