import { prisma } from '@/core/infrastructure/db/prisma';
import { getOrganization, parseOrgSettings } from '@/features/admin/data/org-settings';

import {
  summarizeShift,
  type PaymentMethod,
  type ShiftBill,
  type ShiftSummary,
} from './billing-split';
import { computeOrderTotals } from './order-totals';
import { zonedDayRange, zonedToday } from './zoned-day';

export interface DayEndGroup {
  key: string;
  label: string;
  summary: ShiftSummary;
}

export interface DayEndReport {
  day: string;
  timeZone: string;
  total: ShiftSummary;
  groups: DayEndGroup[];
  cancelled: {
    id: string;
    billNumber: string | null;
    total: number;
    reason: string | null;
    cancelledBy: string | null;
    cancelledAt: Date | null;
  }[];
  closes: {
    id: string;
    device: string;
    openedAt: Date;
    closedAt: Date;
    billCount: number;
    grossSales: number;
    expectedCash: number;
    countedCash: number;
    variance: number;
    closedBy: string | null;
    note: string | null;
  }[];
}

/**
 * Server-side day summary across every counter (and table orders taken in
 * the Orders screen), for a calendar day in the org's time zone. A sale
 * belongs to the day it was billed (billedAt; closedAt for table orders).
 * Cancelled bills are listed and excluded from sales.
 */
export async function getDayEndReport(organizationId: string, day?: string): Promise<DayEndReport> {
  const organization = await getOrganization(organizationId);
  const timeZone = parseOrgSettings(organization.settings).timezone || 'Asia/Kolkata';
  const date = day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : zonedToday(timeZone);
  const { start, end } = zonedDayRange(date, timeZone);
  const inDay = { gte: start, lt: end };

  const [orders, closes] = await Promise.all([
    prisma.posOrder.findMany({
      where: {
        organizationId,
        status: { in: ['PAID', 'CANCELLED'] },
        OR: [{ billedAt: inDay }, { billedAt: null, closedAt: inDay }],
      },
      include: { items: true, payments: true, device: { select: { code: true, name: true } } },
      orderBy: { billedAt: 'asc' },
    }),
    prisma.posShiftClose.findMany({
      where: { organizationId, closedAt: inDay },
      include: { device: { select: { code: true, name: true } } },
      orderBy: { closedAt: 'asc' },
    }),
  ]);

  const toShiftBill = (order: (typeof orders)[number]): ShiftBill => {
    const totals = computeOrderTotals(order);
    return {
      billNumber: order.billNumber ?? `#${order.id.slice(-6)}`,
      billedAt: (order.billedAt ?? order.closedAt ?? order.createdAt).toISOString(),
      total: totals.total,
      taxAmount: totals.taxAmount,
      discountAmount: totals.discountAmount,
      payments: order.payments.map((p) => ({
        method: p.method as PaymentMethod,
        amount: Number(p.amount),
      })),
      cancelled: order.status === 'CANCELLED',
    };
  };

  const byGroup = new Map<string, { label: string; bills: ShiftBill[] }>();
  for (const order of orders) {
    const key = order.device?.code ?? 'TABLES';
    const label = order.device
      ? `${order.device.code} · ${order.device.name}`
      : 'Table / Orders screen';
    const group = byGroup.get(key) ?? { label, bills: [] };
    group.bills.push(toShiftBill(order));
    byGroup.set(key, group);
  }

  return {
    day: date,
    timeZone,
    total: summarizeShift(orders.map(toShiftBill), 0, null),
    groups: [...byGroup.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, g]) => ({ key, label: g.label, summary: summarizeShift(g.bills, 0, null) })),
    cancelled: orders
      .filter((o) => o.status === 'CANCELLED')
      .map((o) => ({
        id: o.id,
        billNumber: o.billNumber,
        total: computeOrderTotals(o).total,
        reason: o.cancelReason,
        cancelledBy: o.cancelledBy,
        cancelledAt: o.cancelledAt,
      })),
    closes: closes.map((c) => ({
      id: c.id,
      device: `${c.device.code} · ${c.device.name}`,
      openedAt: c.openedAt,
      closedAt: c.closedAt,
      billCount: c.billCount,
      grossSales: Number(c.grossSales),
      expectedCash: Number(c.expectedCash),
      countedCash: Number(c.countedCash),
      variance: Number(c.variance),
      closedBy: c.closedBy,
      note: c.note,
    })),
  };
}
