'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';

import { stockTransferSchema } from '../schemas/stock-transfer.schema';
import type { ActionResult } from './action-result';

/**
 * Moves stock between two warehouses. Every line's source balance is
 * checked before anything is written; if any line would push the source
 * warehouse negative, the whole transfer is rejected instead of writing a
 * partial set of ledger entries.
 */
export async function createStockTransfer(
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

  const parsed = stockTransferSchema.safeParse({
    fromWarehouseId: formData.get('fromWarehouseId'),
    toWarehouseId: formData.get('toWarehouseId'),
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

  const [fromWarehouse, toWarehouse] = await Promise.all([
    prisma.warehouse.findFirst({ where: { id: parsed.data.fromWarehouseId, organizationId } }),
    prisma.warehouse.findFirst({ where: { id: parsed.data.toWarehouseId, organizationId } }),
  ]);
  if (!fromWarehouse || !toWarehouse) {
    return { success: false, error: 'One or both warehouses were not found.' };
  }

  const itemIds = [...new Set(parsed.data.lines.map((line) => line.itemId))];
  const items = await prisma.inventoryItem.findMany({
    where: { id: { in: itemIds }, organizationId },
  });
  if (items.length !== itemIds.length) {
    return { success: false, error: 'One or more selected items were not found.' };
  }

  const sourceLevels = await prisma.stockLevel.findMany({
    where: { itemId: { in: itemIds }, warehouseId: parsed.data.fromWarehouseId },
  });
  const sourceQtyByItem = new Map(sourceLevels.map((l) => [l.itemId, Number(l.quantity)]));
  const requestedByItem = new Map<string, number>();
  for (const line of parsed.data.lines) {
    requestedByItem.set(line.itemId, (requestedByItem.get(line.itemId) ?? 0) + line.quantity);
  }
  for (const [itemId, requestedQty] of requestedByItem) {
    const available = sourceQtyByItem.get(itemId) ?? 0;
    if (requestedQty > available) {
      const item = items.find((i) => i.id === itemId);
      return {
        success: false,
        error: `Not enough stock of "${item?.name ?? itemId}" in ${fromWarehouse.name} (have ${available}, need ${requestedQty}).`,
      };
    }
  }

  const destLevels = await prisma.stockLevel.findMany({
    where: { itemId: { in: itemIds }, warehouseId: parsed.data.toWarehouseId },
  });
  const destQtyByItem = new Map(destLevels.map((l) => [l.itemId, Number(l.quantity)]));
  const destAvgCostByItem = new Map(destLevels.map((l) => [l.itemId, Number(l.avgCost)]));
  const sourceAvgCostByItem = new Map(sourceLevels.map((l) => [l.itemId, Number(l.avgCost)]));

  const transfer = await prisma.stockTransfer.create({
    data: {
      organizationId,
      fromWarehouseId: parsed.data.fromWarehouseId,
      toWarehouseId: parsed.data.toWarehouseId,
      notes: parsed.data.notes || null,
      items: {
        create: parsed.data.lines.map((line) => ({ itemId: line.itemId, quantity: line.quantity })),
      },
    },
  });

  const operations: Prisma.PrismaPromise<unknown>[] = [];
  const runningSource = new Map(sourceQtyByItem);
  const runningDest = new Map(destQtyByItem);

  for (const line of parsed.data.lines) {
    const newSourceQty = (runningSource.get(line.itemId) ?? 0) - line.quantity;
    runningSource.set(line.itemId, newSourceQty);
    const newDestQty = (runningDest.get(line.itemId) ?? 0) + line.quantity;
    runningDest.set(line.itemId, newDestQty);
    // Stock moves at its existing cost — the destination inherits the
    // source warehouse's average cost for this item (falling back to its
    // own if the source has no cost history, e.g. first-ever transfer in).
    const movedCost =
      sourceAvgCostByItem.get(line.itemId) ?? destAvgCostByItem.get(line.itemId) ?? 0;

    operations.push(
      prisma.stockLedgerEntry.create({
        data: {
          organizationId,
          itemId: line.itemId,
          warehouseId: parsed.data.fromWarehouseId,
          type: 'OUT',
          quantity: line.quantity,
          refType: 'STOCK_TRANSFER',
          refId: transfer.id,
          balanceAfter: newSourceQty,
        },
      }),
      prisma.stockLevel.upsert({
        where: {
          itemId_warehouseId: { itemId: line.itemId, warehouseId: parsed.data.fromWarehouseId },
        },
        create: {
          itemId: line.itemId,
          warehouseId: parsed.data.fromWarehouseId,
          quantity: newSourceQty,
          avgCost: movedCost,
        },
        update: { quantity: newSourceQty },
      }),
      prisma.stockLedgerEntry.create({
        data: {
          organizationId,
          itemId: line.itemId,
          warehouseId: parsed.data.toWarehouseId,
          type: 'IN',
          quantity: line.quantity,
          refType: 'STOCK_TRANSFER',
          refId: transfer.id,
          balanceAfter: newDestQty,
        },
      }),
      prisma.stockLevel.upsert({
        where: {
          itemId_warehouseId: { itemId: line.itemId, warehouseId: parsed.data.toWarehouseId },
        },
        create: {
          itemId: line.itemId,
          warehouseId: parsed.data.toWarehouseId,
          quantity: newDestQty,
          avgCost: movedCost,
        },
        update: { quantity: newDestQty, avgCost: movedCost },
      }),
    );
  }

  await prisma.$transaction(operations);

  revalidatePath('/inventory/transfers');
  revalidatePath('/inventory/items');
  revalidatePath('/inventory');
  return { success: true };
}
