import { prisma } from '@/core/infrastructure/db/prisma';

export interface StockLedgerFilters {
  itemId?: string;
  warehouseId?: string;
  take?: number;
}

export function getStockLedger(organizationId: string, filters: StockLedgerFilters = {}) {
  return prisma.stockLedgerEntry.findMany({
    where: {
      organizationId,
      ...(filters.itemId ? { itemId: filters.itemId } : {}),
      ...(filters.warehouseId ? { warehouseId: filters.warehouseId } : {}),
    },
    include: {
      item: { select: { name: true, sku: true } },
      warehouse: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: filters.take ?? 50,
  });
}

// --- Added for Reports & Analytics (Phase 9) --------------------------------
// Neither of the queries below existed anywhere yet — getStockLedger() above
// returns raw entries for a recent-activity feed, not a date-ranged total or
// a top-N ranking — so they're added here rather than duplicated in the
// reports feature.

export interface StockMovementTotals {
  totalIn: number;
  totalOut: number;
}

export async function getStockMovementTotals(
  organizationId: string,
  dateRange: { from: Date; to: Date },
): Promise<StockMovementTotals> {
  const groups = await prisma.stockLedgerEntry.groupBy({
    by: ['type'],
    where: { organizationId, createdAt: { gte: dateRange.from, lt: dateRange.to } },
    _sum: { quantity: true },
  });

  return {
    totalIn: Number(groups.find((g) => g.type === 'IN')?._sum.quantity ?? 0),
    totalOut: Number(groups.find((g) => g.type === 'OUT')?._sum.quantity ?? 0),
  };
}

export interface TopConsumedItem {
  itemId: string;
  itemName: string;
  sku: string;
  quantityOut: number;
}

/** Items with the largest OUT quantity (consumption/sales/wastage) in the given range. */
export async function getTopConsumedItems(
  organizationId: string,
  dateRange: { from: Date; to: Date },
  take = 10,
): Promise<TopConsumedItem[]> {
  const groups = await prisma.stockLedgerEntry.groupBy({
    by: ['itemId'],
    where: { organizationId, type: 'OUT', createdAt: { gte: dateRange.from, lt: dateRange.to } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take,
  });
  if (groups.length === 0) return [];

  const items = await prisma.inventoryItem.findMany({
    where: { id: { in: groups.map((g) => g.itemId) } },
    select: { id: true, name: true, sku: true },
  });
  const itemById = new Map(items.map((item) => [item.id, item]));

  return groups.map((g) => ({
    itemId: g.itemId,
    itemName: itemById.get(g.itemId)?.name ?? g.itemId,
    sku: itemById.get(g.itemId)?.sku ?? '',
    quantityOut: Number(g._sum.quantity ?? 0),
  }));
}
