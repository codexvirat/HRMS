'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';

import { recalculateAvgCost } from '../data/stock-math';
import { purchaseOrderSchema, receivePurchaseOrderSchema } from '../schemas/purchase-order.schema';
import type { ActionResult } from './action-result';

export interface CreatePurchaseOrderResult extends ActionResult {
  poId?: string;
}

export async function createPurchaseOrder(
  _prev: CreatePurchaseOrderResult | null,
  formData: FormData,
): Promise<CreatePurchaseOrderResult> {
  const organizationId = await requireActiveOrganizationId();

  let rawLines: unknown;
  try {
    rawLines = JSON.parse(String(formData.get('linesJson') || '[]'));
  } catch {
    return { success: false, error: 'Invalid line items.' };
  }

  const parsed = purchaseOrderSchema.safeParse({
    supplierId: formData.get('supplierId'),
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

  const supplier = await prisma.supplier.findFirst({
    where: { id: parsed.data.supplierId, organizationId },
  });
  if (!supplier) {
    return { success: false, error: 'Supplier not found.' };
  }

  const itemIds = [...new Set(parsed.data.lines.map((line) => line.itemId))];
  const items = await prisma.inventoryItem.findMany({
    where: { id: { in: itemIds }, organizationId },
  });
  if (items.length !== itemIds.length) {
    return { success: false, error: 'One or more selected items were not found.' };
  }

  const po = await prisma.purchaseOrder.create({
    data: {
      organizationId,
      supplierId: parsed.data.supplierId,
      notes: parsed.data.notes || null,
      status: 'ORDERED',
      items: {
        create: parsed.data.lines.map((line) => ({
          itemId: line.itemId,
          quantity: line.quantity,
          unitCost: line.unitCost,
        })),
      },
    },
  });

  revalidatePath('/inventory/purchase-orders');
  return { success: true, poId: po.id };
}

export async function cancelPurchaseOrder(poId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const po = await prisma.purchaseOrder.findFirst({ where: { id: poId, organizationId } });
  if (!po) {
    return { success: false, error: 'Purchase order not found.' };
  }
  if (po.status === 'RECEIVED' || po.status === 'CANCELLED') {
    return { success: false, error: `This purchase order is already ${po.status.toLowerCase()}.` };
  }

  await prisma.purchaseOrder.update({ where: { id: poId }, data: { status: 'CANCELLED' } });
  revalidatePath(`/inventory/purchase-orders/${poId}`);
  revalidatePath('/inventory/purchase-orders');
  return { success: true };
}

/**
 * Receives some or all lines of a purchase order into a warehouse: records a
 * StockBatch per line (for expiry/batch tracking), an immutable IN
 * StockLedgerEntry, and rolls the item's StockLevel balance/avgCost forward
 * using a weighted average. All writes for the receipt happen in one
 * transaction so a failure partway through never leaves the ledger and the
 * denormalized StockLevel out of sync.
 */
export async function receivePurchaseOrder(
  poId: string,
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

  const parsed = receivePurchaseOrderSchema.safeParse({
    warehouseId: formData.get('warehouseId'),
    lines: rawLines,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const po = await prisma.purchaseOrder.findFirst({
    where: { id: poId, organizationId },
    include: { items: true },
  });
  if (!po) {
    return { success: false, error: 'Purchase order not found.' };
  }
  if (po.status === 'RECEIVED' || po.status === 'CANCELLED') {
    return { success: false, error: `This purchase order is already ${po.status.toLowerCase()}.` };
  }

  const warehouse = await prisma.warehouse.findFirst({
    where: { id: parsed.data.warehouseId, organizationId },
  });
  if (!warehouse) {
    return { success: false, error: 'Warehouse not found.' };
  }

  const poItemsById = new Map(po.items.map((item) => [item.id, item]));
  for (const line of parsed.data.lines) {
    const poItem = poItemsById.get(line.poItemId);
    if (!poItem) {
      return { success: false, error: 'One or more lines do not belong to this purchase order.' };
    }
    if (line.quantity > Number(poItem.quantity)) {
      return { success: false, error: 'Received quantity cannot exceed the ordered quantity.' };
    }
  }

  // Running balance per item, seeded from the current StockLevel, so multiple
  // receive lines for the same item in a single submission still
  // weighted-average correctly without re-reading mid-transaction.
  const itemIds = [
    ...new Set(parsed.data.lines.map((line) => poItemsById.get(line.poItemId)!.itemId)),
  ];
  const existingLevels = await prisma.stockLevel.findMany({
    where: { itemId: { in: itemIds }, warehouseId: parsed.data.warehouseId },
  });
  const balances = new Map<string, { quantity: number; avgCost: number }>(
    itemIds.map((itemId) => {
      const existing = existingLevels.find((level) => level.itemId === itemId);
      return [
        itemId,
        { quantity: Number(existing?.quantity ?? 0), avgCost: Number(existing?.avgCost ?? 0) },
      ];
    }),
  );

  const operations: Prisma.PrismaPromise<unknown>[] = [];

  for (const line of parsed.data.lines) {
    const poItem = poItemsById.get(line.poItemId)!;
    const current = balances.get(poItem.itemId)!;
    const next = recalculateAvgCost(
      current.quantity,
      current.avgCost,
      line.quantity,
      line.unitCost,
    );
    balances.set(poItem.itemId, next);

    operations.push(
      prisma.stockBatch.create({
        data: {
          itemId: poItem.itemId,
          warehouseId: parsed.data.warehouseId,
          batchNo: line.batchNo,
          quantity: line.quantity,
          costPrice: line.unitCost,
          expiryDate: line.expiryDate ? new Date(line.expiryDate) : null,
        },
      }),
    );
    operations.push(
      prisma.stockLedgerEntry.create({
        data: {
          organizationId,
          itemId: poItem.itemId,
          warehouseId: parsed.data.warehouseId,
          type: 'IN',
          quantity: line.quantity,
          refType: 'PURCHASE_ORDER',
          refId: poId,
          balanceAfter: next.quantity,
        },
      }),
    );
    operations.push(
      prisma.stockLevel.upsert({
        where: {
          itemId_warehouseId: { itemId: poItem.itemId, warehouseId: parsed.data.warehouseId },
        },
        create: {
          itemId: poItem.itemId,
          warehouseId: parsed.data.warehouseId,
          quantity: next.quantity,
          avgCost: next.avgCost,
        },
        update: { quantity: next.quantity, avgCost: next.avgCost },
      }),
    );
  }

  const allItemsFullyReceived = po.items.every((item) => {
    const line = parsed.data.lines.find((l) => l.poItemId === item.id);
    return Boolean(line) && Number(line!.quantity) >= Number(item.quantity);
  });

  if (allItemsFullyReceived) {
    operations.push(
      prisma.purchaseOrder.update({ where: { id: poId }, data: { status: 'RECEIVED' } }),
    );
  }

  await prisma.$transaction(operations);

  revalidatePath(`/inventory/purchase-orders/${poId}`);
  revalidatePath('/inventory/purchase-orders');
  revalidatePath('/inventory/items');
  revalidatePath('/inventory');
  return { success: true };
}
