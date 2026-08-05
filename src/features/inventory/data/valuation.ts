import { prisma } from '@/core/infrastructure/db/prisma';

export interface ValuationRow {
  itemId: string;
  itemName: string;
  sku: string;
  warehouseId: string;
  warehouseName: string;
  quantity: number;
  avgCost: number;
  value: number;
}

export interface StockValuation {
  rows: ValuationRow[];
  total: number;
}

export async function getStockValuation(organizationId: string): Promise<StockValuation> {
  const levels = await prisma.stockLevel.findMany({
    where: { item: { organizationId } },
    include: {
      item: { select: { name: true, sku: true } },
      warehouse: { select: { name: true } },
    },
    orderBy: { item: { name: 'asc' } },
  });

  const rows = levels
    .map((level) => {
      const quantity = Number(level.quantity);
      const avgCost = Number(level.avgCost);
      return {
        itemId: level.itemId,
        itemName: level.item.name,
        sku: level.item.sku,
        warehouseId: level.warehouseId,
        warehouseName: level.warehouse.name,
        quantity,
        avgCost,
        value: quantity * avgCost,
      };
    })
    .filter((row) => row.quantity !== 0);

  return { rows, total: rows.reduce((sum, row) => sum + row.value, 0) };
}
