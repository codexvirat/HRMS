// Cross-module KPI row for the Reports hub. The daily revenue series follows
// the same pattern as the main dashboard's revenue chart
// (src/features/dashboard/data/get-dashboard-data.ts) but generalized to an
// arbitrary date range instead of a fixed trailing 7 days, since a report
// needs to respect the user's selected range.

import { prisma } from '@/core/infrastructure/db/prisma';
import { getCrmOverviewStats } from '@/features/crm/data/overview';

import type { DateRange } from '../lib/date-range';
import { getHotelReport } from './hotel-metrics';
import { getRestaurantReport } from './pos-metrics';

export interface DailyRevenuePoint {
  date: string;
  revenue: number;
}

export interface ReportsOverview {
  combinedRevenue: number;
  occupancyRate: number;
  averageOrderValue: number;
  activeCustomers: number;
  dailyRevenue: DailyRevenuePoint[];
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// A report spanning many months would otherwise render an unreadable chart
// with hundreds of bars — cap the series and let the KPI totals (which are
// unaffected) still cover the full range.
const MAX_CHART_DAYS = 92;

export async function getReportsOverview(
  organizationId: string,
  dateRange: DateRange,
): Promise<ReportsOverview> {
  const [hotel, restaurant, crmStats, invoices, posPayments] = await Promise.all([
    getHotelReport(organizationId, dateRange),
    getRestaurantReport(organizationId, dateRange),
    getCrmOverviewStats(organizationId),
    prisma.invoice.findMany({
      where: { organizationId, createdAt: { gte: dateRange.from, lt: dateRange.to } },
      select: { total: true, createdAt: true },
    }),
    prisma.posPayment.findMany({
      where: { organizationId, createdAt: { gte: dateRange.from, lt: dateRange.to } },
      select: { amount: true, createdAt: true },
    }),
  ]);

  const totalDays = Math.max(
    1,
    Math.round((dateRange.to.getTime() - dateRange.from.getTime()) / 86_400_000),
  );
  const chartDays = Math.min(totalDays, MAX_CHART_DAYS);
  const chartStart = new Date(dateRange.to);
  chartStart.setDate(chartStart.getDate() - chartDays);

  const dailyRevenue: DailyRevenuePoint[] = Array.from({ length: chartDays }, (_, i) => {
    const day = new Date(chartStart);
    day.setDate(day.getDate() + i);
    const dayStart = startOfDay(day).getTime();
    const pmsTotal = invoices
      .filter((inv) => startOfDay(inv.createdAt).getTime() === dayStart)
      .reduce((sum, inv) => sum + Number(inv.total), 0);
    const posTotal = posPayments
      .filter((p) => startOfDay(p.createdAt).getTime() === dayStart)
      .reduce((sum, p) => sum + Number(p.amount), 0);
    return {
      date: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: pmsTotal + posTotal,
    };
  });

  const combinedRevenue =
    invoices.reduce((sum, inv) => sum + Number(inv.total), 0) +
    posPayments.reduce((sum, p) => sum + Number(p.amount), 0);

  return {
    combinedRevenue,
    occupancyRate: hotel.occupancyRate,
    averageOrderValue: restaurant.averageOrderValue,
    activeCustomers: crmStats.totalCustomers,
    dailyRevenue,
  };
}
