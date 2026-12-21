import { prisma } from '@/core/infrastructure/db/prisma';
import { getOrganization, parseOrgSettings } from '@/features/admin/data/org-settings';

import { computeOrderTotals } from './order-totals';
import { zonedDayRange, zonedToday } from './zoned-day';

/**
 * Bills (and open table orders) for one day in the org's time zone, newest
 * first, optionally filtered by bill number / customer phone / name.
 */
export async function getBills(organizationId: string, opts: { day?: string; q?: string }) {
  const organization = await getOrganization(organizationId);
  const settings = parseOrgSettings(organization.settings);
  const timeZone = settings.timezone || 'Asia/Kolkata';
  const day = opts.day && /^\d{4}-\d{2}-\d{2}$/.test(opts.day) ? opts.day : zonedToday(timeZone);
  const { start, end } = zonedDayRange(day, timeZone);
  const q = opts.q?.trim();

  const orders = await prisma.posOrder.findMany({
    where: {
      organizationId,
      OR: [
        { billedAt: { gte: start, lt: end } },
        { billedAt: null, createdAt: { gte: start, lt: end } },
      ],
      ...(q
        ? {
            AND: [
              {
                OR: [
                  { billNumber: { contains: q, mode: 'insensitive' as const } },
                  { customerPhone: { contains: q } },
                  { customerName: { contains: q, mode: 'insensitive' as const } },
                ],
              },
            ],
          }
        : {}),
    },
    include: {
      items: true,
      payments: true,
      device: { select: { code: true } },
      tables: { include: { table: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  return {
    day,
    timeZone,
    currency: settings.currency || 'INR',
    bills: orders.map((o) => {
      const totals = computeOrderTotals(o);
      const table =
        o.tables.map((t) => t.table.name).join(', ') ||
        (o.notes?.startsWith('Table: ') ? o.notes.slice(7).split(' · ')[0] : null);
      return {
        id: o.id,
        billNumber: o.billNumber,
        at: o.billedAt ?? o.createdAt,
        type: o.type,
        table,
        customer: o.customerName || o.customerPhone || null,
        items: o.items.reduce((s, i) => s + i.quantity, 0),
        total: totals.total,
        methods: [...new Set(o.payments.map((p) => p.method))],
        status: o.status,
        counter: o.device?.code ?? null,
        cancelReason: o.cancelReason,
      };
    }),
  };
}
