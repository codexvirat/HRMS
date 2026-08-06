// Assembles the compact "context" object fed to the AI narration provider
// (chat + report narrative). Deliberately reads Phase 9's already-aggregated
// Reports data helpers (getReportsOverview, getInventoryReport) plus
// Finance's own receivables helper, rather than requerying raw tables —
// this is composition, not a parallel analytics implementation. Kept small
// and relevant on purpose: the whole point of a "business summary" is a
// compact prompt payload, not a dump of every table.

import { getOutstandingReceivablesTotal } from '@/features/finance/data/invoices';
import { getInventoryReport } from '@/features/reports/data/inventory-report';
import { getReportsOverview } from '@/features/reports/data/overview';
import type { DateRange } from '@/features/reports/lib/date-range';

export interface BusinessSummary {
  from: string;
  to: string;
  combinedRevenue: number;
  hotelOccupancyRatePercent: number;
  restaurantAverageOrderValue: number;
  activeCrmCustomers: number;
  topConsumedItems: { name: string; quantity: number }[];
  lowStockItemCount: number;
  outstandingReceivables: number;
}

export async function getBusinessSummary(
  organizationId: string,
  dateRange: DateRange,
): Promise<BusinessSummary> {
  const [overview, inventoryReport, outstandingReceivables] = await Promise.all([
    getReportsOverview(organizationId, dateRange),
    getInventoryReport(organizationId, dateRange),
    getOutstandingReceivablesTotal(organizationId),
  ]);

  return {
    from: dateRange.from.toISOString().slice(0, 10),
    to: dateRange.to.toISOString().slice(0, 10),
    combinedRevenue: overview.combinedRevenue,
    hotelOccupancyRatePercent: overview.occupancyRate,
    restaurantAverageOrderValue: overview.averageOrderValue,
    activeCrmCustomers: overview.activeCustomers,
    topConsumedItems: inventoryReport.topConsumed
      .slice(0, 5)
      .map((item) => ({ name: item.itemName, quantity: item.quantityOut })),
    lowStockItemCount: inventoryReport.lowStockItems.length,
    outstandingReceivables,
  };
}

/** A trailing window ending "now" — used to ground the chatbot in recent data without requiring the user to pick a range. */
export function trailingDateRange(days: number): DateRange {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - days);
  return { from, to };
}
