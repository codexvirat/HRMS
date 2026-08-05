import { prisma } from '@/core/infrastructure/db/prisma';

export interface LowStockItem {
  id: string;
  name: string;
  sku: string;
  unitSymbol: string;
  totalQuantity: number;
  reorderLevel: number;
}

/**
 * Items whose stock, summed across every warehouse, has fallen to or below
 * their reorder level. Inactive items are excluded — they're no longer
 * meant to be replenished.
 */
export async function getLowStockItems(organizationId: string): Promise<LowStockItem[]> {
  const items = await prisma.inventoryItem.findMany({
    where: { organizationId, isActive: true },
    include: {
      unit: { select: { symbol: true } },
      stockLevels: { select: { quantity: true } },
    },
  });

  return items
    .map((item) => {
      const totalQuantity = item.stockLevels.reduce(
        (sum, level) => sum + Number(level.quantity),
        0,
      );
      return {
        id: item.id,
        name: item.name,
        sku: item.sku,
        unitSymbol: item.unit.symbol,
        totalQuantity,
        reorderLevel: Number(item.reorderLevel),
      };
    })
    .filter((item) => item.totalQuantity <= item.reorderLevel)
    .sort((a, b) => a.totalQuantity - b.totalQuantity);
}

export async function getStockLevelsByWarehouse(organizationId: string, warehouseId: string) {
  return prisma.stockLevel.findMany({
    where: { warehouseId, item: { organizationId } },
    include: { item: { select: { name: true, sku: true, unit: { select: { symbol: true } } } } },
    orderBy: { item: { name: 'asc' } },
  });
}
