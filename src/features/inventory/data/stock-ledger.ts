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
