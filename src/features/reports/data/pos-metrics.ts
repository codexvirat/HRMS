// Prisma query for the Restaurant report — pure AOV/peak-hours math lives
// in pos-math.ts (kept Prisma-free so it can be unit tested directly).

import { prisma } from '@/core/infrastructure/db/prisma';
import { computeOrderTotals } from '@/features/pos/data/order-totals';

import type { DateRange } from '../lib/date-range';
import { bucketOrdersByHour, calculateAverageOrderValue, type HourlyBucket } from './pos-math';

export interface CategorySales {
  categoryId: string;
  categoryName: string;
  revenue: number;
  quantity: number;
}

export interface OrderTypeBreakdown {
  type: string;
  count: number;
  revenue: number;
}

export interface RestaurantReport {
  orderCount: number;
  averageOrderValue: number;
  salesByCategory: CategorySales[];
  orderTypeBreakdown: OrderTypeBreakdown[];
  peakHours: HourlyBucket[];
}

/**
 * Completed sales only (status PAID, closedAt in range) — an OPEN order
 * hasn't settled yet and CANCELLED never earned revenue, so neither belongs
 * in a sales report.
 */
export async function getRestaurantReport(
  organizationId: string,
  dateRange: DateRange,
): Promise<RestaurantReport> {
  const orders = await prisma.posOrder.findMany({
    where: {
      organizationId,
      status: 'PAID',
      closedAt: { gte: dateRange.from, lt: dateRange.to },
    },
    include: {
      items: {
        include: { menuItem: { include: { category: { select: { id: true, name: true } } } } },
      },
      payments: true,
    },
  });

  const ordersWithTotals = orders.map((order) => ({
    at: order.closedAt ?? order.createdAt,
    type: order.type,
    total: computeOrderTotals(order).total,
  }));

  const categoryTotals = new Map<string, { name: string; revenue: number; quantity: number }>();
  for (const order of orders) {
    for (const item of order.items) {
      const category = item.menuItem.category;
      const lineRevenue = item.quantity * Number(item.unitPrice);
      const entry = categoryTotals.get(category.id) ?? {
        name: category.name,
        revenue: 0,
        quantity: 0,
      };
      entry.revenue += lineRevenue;
      entry.quantity += item.quantity;
      categoryTotals.set(category.id, entry);
    }
  }

  const typeTotals = new Map<string, { count: number; revenue: number }>();
  for (const order of ordersWithTotals) {
    const entry = typeTotals.get(order.type) ?? { count: 0, revenue: 0 };
    entry.count += 1;
    entry.revenue += order.total;
    typeTotals.set(order.type, entry);
  }

  return {
    orderCount: orders.length,
    averageOrderValue: calculateAverageOrderValue(ordersWithTotals),
    salesByCategory: [...categoryTotals.entries()]
      .map(([categoryId, v]) => ({
        categoryId,
        categoryName: v.name,
        revenue: v.revenue,
        quantity: v.quantity,
      }))
      .sort((a, b) => b.revenue - a.revenue),
    orderTypeBreakdown: [...typeTotals.entries()].map(([type, v]) => ({
      type,
      count: v.count,
      revenue: v.revenue,
    })),
    peakHours: bucketOrdersByHour(ordersWithTotals),
  };
}
