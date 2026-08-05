'use server';

import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';

import { computeIngredientConsumption } from '../data/stock-math';
import { getDefaultWarehouse } from '../data/warehouses';

/**
 * Deducts recipe ingredients for every item on a now-paid POS order from the
 * organization's default warehouse (its first warehouse — there's no
 * "primary warehouse" flag, and most restaurants only run one kitchen
 * store). Menu items without a Recipe are skipped, and if the org hasn't
 * set up Inventory ERP at all (no warehouse yet) this is a no-op.
 *
 * Deliberately never blocks or throws on insufficient stock — a kitchen
 * running out of a tracked ingredient shouldn't prevent completing a sale,
 * it should just show up as a negative balance on the inventory side for
 * staff to reconcile.
 */
export async function consumeForOrder(orderId: string, organizationId: string): Promise<void> {
  const order = await prisma.posOrder.findFirst({
    where: { id: orderId, organizationId },
    include: {
      items: { include: { menuItem: { include: { recipe: { include: { ingredients: true } } } } } },
    },
  });
  if (!order) return;

  const warehouse = await getDefaultWarehouse(organizationId);
  if (!warehouse) return;

  const consumptionByItem = new Map<string, number>();
  for (const orderItem of order.items) {
    const recipe = orderItem.menuItem.recipe;
    if (!recipe || recipe.ingredients.length === 0) continue;

    const consumption = computeIngredientConsumption(
      recipe.ingredients.map((ingredient) => ({
        itemId: ingredient.itemId,
        unitId: ingredient.unitId,
        quantity: Number(ingredient.quantity),
      })),
      orderItem.quantity,
    );
    for (const line of consumption) {
      consumptionByItem.set(line.itemId, (consumptionByItem.get(line.itemId) ?? 0) + line.quantity);
    }
  }

  if (consumptionByItem.size === 0) return;

  const itemIds = [...consumptionByItem.keys()];
  const levels = await prisma.stockLevel.findMany({
    where: { itemId: { in: itemIds }, warehouseId: warehouse.id },
  });
  const qtyByItem = new Map(levels.map((level) => [level.itemId, Number(level.quantity)]));
  const avgCostByItem = new Map(levels.map((level) => [level.itemId, Number(level.avgCost)]));

  const operations: Prisma.PrismaPromise<unknown>[] = [];
  for (const [itemId, quantity] of consumptionByItem) {
    const newQty = (qtyByItem.get(itemId) ?? 0) - quantity;
    operations.push(
      prisma.stockLedgerEntry.create({
        data: {
          organizationId,
          itemId,
          warehouseId: warehouse.id,
          type: 'OUT',
          quantity,
          refType: 'POS_ORDER',
          refId: orderId,
          balanceAfter: newQty,
        },
      }),
      prisma.stockLevel.upsert({
        where: { itemId_warehouseId: { itemId, warehouseId: warehouse.id } },
        create: {
          itemId,
          warehouseId: warehouse.id,
          quantity: newQty,
          avgCost: avgCostByItem.get(itemId) ?? 0,
        },
        update: { quantity: newQty },
      }),
    );
  }

  await prisma.$transaction(operations);
}
