// Inventory Forecast (days-until-stockout per item) — Prisma-backed. Reuses
// the existing reorder-level concept from stock-levels.ts's
// getLowStockItems() (currentQuantity <= reorderLevel) for the "at risk"
// flag, rather than inventing a separate lead-time/threshold concept: an
// item is genuinely at risk when it is both actively running out (a
// forecast-able stockout) AND already at/below the level that should have
// triggered a reorder. Trailing consumption comes from
// StockLedgerEntry OUT entries, the same ledger stock-ledger.ts's
// getStockMovementTotals()/getTopConsumedItems() already read — this adds
// the one new per-item, per-window grouping those don't expose.

import { prisma } from '@/core/infrastructure/db/prisma';

import { daysUntilStockout } from './forecast-math';

const TRAILING_CONSUMPTION_DAYS = 30;

export interface InventoryForecastItem {
  itemId: string;
  itemName: string;
  sku: string;
  unitSymbol: string;
  currentQuantity: number;
  reorderLevel: number;
  dailyConsumptionRate: number;
  /** null = not meaningfully depleting on current trend (no/negligible consumption). */
  daysUntilStockout: number | null;
  /** Actively depleting AND already at/below its reorder level. */
  atRisk: boolean;
}

export async function getInventoryForecast(
  organizationId: string,
): Promise<InventoryForecastItem[]> {
  const windowStart = new Date();
  windowStart.setDate(windowStart.getDate() - TRAILING_CONSUMPTION_DAYS);

  const [items, consumption] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { organizationId, isActive: true },
      include: {
        unit: { select: { symbol: true } },
        stockLevels: { select: { quantity: true } },
      },
    }),
    prisma.stockLedgerEntry.groupBy({
      by: ['itemId'],
      where: { organizationId, type: 'OUT', createdAt: { gte: windowStart } },
      _sum: { quantity: true },
    }),
  ]);

  const consumedByItem = new Map(
    consumption.map((row) => [row.itemId, Number(row._sum.quantity ?? 0)]),
  );

  return items
    .map((item) => {
      const currentQuantity = item.stockLevels.reduce(
        (sum, level) => sum + Number(level.quantity),
        0,
      );
      const totalConsumed = consumedByItem.get(item.id) ?? 0;
      const dailyConsumptionRate = totalConsumed / TRAILING_CONSUMPTION_DAYS;
      const reorderLevel = Number(item.reorderLevel);
      const stockoutDays = daysUntilStockout(currentQuantity, dailyConsumptionRate);

      return {
        itemId: item.id,
        itemName: item.name,
        sku: item.sku,
        unitSymbol: item.unit.symbol,
        currentQuantity,
        reorderLevel,
        dailyConsumptionRate,
        daysUntilStockout: stockoutDays,
        atRisk: stockoutDays !== null && currentQuantity <= reorderLevel,
      };
    })
    .sort((a, b) => {
      if (a.daysUntilStockout === null && b.daysUntilStockout === null) return 0;
      if (a.daysUntilStockout === null) return 1;
      if (b.daysUntilStockout === null) return -1;
      return a.daysUntilStockout - b.daysUntilStockout;
    });
}
