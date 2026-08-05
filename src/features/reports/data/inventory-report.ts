// Thin composition over inventory's own data helpers — no new valuation or
// low-stock math here, just the date-ranged movement/consumption queries
// added to stock-ledger.ts for this phase.

import {
  getStockMovementTotals,
  getTopConsumedItems,
  type StockMovementTotals,
  type TopConsumedItem,
} from '@/features/inventory/data/stock-ledger';
import { getLowStockItems, type LowStockItem } from '@/features/inventory/data/stock-levels';
import { getStockValuation, type StockValuation } from '@/features/inventory/data/valuation';

import type { DateRange } from '../lib/date-range';

export interface InventoryReport {
  valuation: StockValuation;
  lowStockItems: LowStockItem[];
  movement: StockMovementTotals;
  topConsumed: TopConsumedItem[];
}

export async function getInventoryReport(
  organizationId: string,
  dateRange: DateRange,
): Promise<InventoryReport> {
  const [valuation, lowStockItems, movement, topConsumed] = await Promise.all([
    getStockValuation(organizationId),
    getLowStockItems(organizationId),
    getStockMovementTotals(organizationId, dateRange),
    getTopConsumedItems(organizationId, dateRange),
  ]);

  return { valuation, lowStockItems, movement, topConsumed };
}
