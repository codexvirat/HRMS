import { prisma } from '@/core/infrastructure/db/prisma';
import { getLowStockItems } from '@/features/inventory/data/stock-levels';
import { computeOrderTotals } from '@/features/pos/data/orders';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: string;
  joinedAt: Date;
}

export interface ActivityEntry {
  id: string;
  action: string;
  entityType: string;
  userName: string | null;
  createdAt: Date;
}

export interface DashboardData {
  organizationName: string;
  memberCount: number;
  staff: StaffMember[];
  recentActivity: ActivityEntry[];
  revenue: { total: number; changePct: number | null };
  todaysSales: number;
  occupancy: { occupiedRooms: number; totalRooms: number };
  roomStatus: { available: number; occupied: number; cleaning: number; maintenance: number };
  reservations: { id: string; guestName: string; checkIn: string; status: string }[];
  pendingPayments: { count: number; total: number };
  revenueSeries: { date: string; revenue: number }[];
  restaurantOrders: { id: string; table: string; status: string; total: number }[];
  inventoryAlerts: { id: string; item: string; quantity: number }[];
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export async function getDashboardData(organizationId: string): Promise<DashboardData> {
  const today = startOfDay(new Date());
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [
    organization,
    members,
    auditLogs,
    roomCounts,
    upcomingReservations,
    allInvoices,
    unpaidInvoices,
    recentInvoices,
    allPosPayments,
    recentPosPayments,
    openOrders,
    lowStockItems,
  ] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: organizationId } }),
    prisma.member.findMany({
      where: { organizationId },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.auditLog.findMany({
      where: { organizationId },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    prisma.room.groupBy({ by: ['status'], where: { organizationId }, _count: true }),
    prisma.reservation.findMany({
      where: { organizationId, status: { in: ['CONFIRMED', 'CHECKED_IN'] } },
      orderBy: { checkInDate: 'asc' },
      take: 5,
      include: { guest: { select: { name: true } } },
    }),
    prisma.invoice.aggregate({ where: { organizationId }, _sum: { total: true } }),
    prisma.invoice.aggregate({
      where: { organizationId, status: 'UNPAID' },
      _sum: { total: true },
      _count: true,
    }),
    prisma.invoice.findMany({
      where: { organizationId, createdAt: { gte: sevenDaysAgo } },
      select: { total: true, createdAt: true },
    }),
    prisma.posPayment.aggregate({ where: { organizationId }, _sum: { amount: true } }),
    prisma.posPayment.findMany({
      where: { organizationId, createdAt: { gte: sevenDaysAgo } },
      select: { amount: true, createdAt: true },
    }),
    prisma.posOrder.findMany({
      where: { organizationId, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        tables: { include: { table: { select: { name: true } } } },
        items: true,
        payments: true,
      },
    }),
    getLowStockItems(organizationId),
  ]);

  const totalRooms = roomCounts.reduce((sum, r) => sum + r._count, 0);
  const countByStatus = (status: string) =>
    roomCounts.find((r) => r.status === status)?._count ?? 0;

  const todaysPmsSales = recentInvoices
    .filter((inv) => startOfDay(inv.createdAt).getTime() === today.getTime())
    .reduce((sum, inv) => sum + Number(inv.total), 0);
  const todaysPosSales = recentPosPayments
    .filter((p) => startOfDay(p.createdAt).getTime() === today.getTime())
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const revenueByDay = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(sevenDaysAgo);
    date.setDate(date.getDate() + i);
    const pmsTotal = recentInvoices
      .filter((inv) => startOfDay(inv.createdAt).getTime() === date.getTime())
      .reduce((sum, inv) => sum + Number(inv.total), 0);
    const posTotal = recentPosPayments
      .filter((p) => startOfDay(p.createdAt).getTime() === date.getTime())
      .reduce((sum, p) => sum + Number(p.amount), 0);
    return {
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: pmsTotal + posTotal,
    };
  });
  // An all-zero week isn't worth charting — the empty state reads better
  // for a brand-new organization than a flat line at $0.
  const revenueSeries = revenueByDay.some((d) => d.revenue > 0) ? revenueByDay : [];

  return {
    organizationName: organization.name,
    memberCount: members.length,
    staff: members.map((member) => ({
      id: member.id,
      name: member.user.name || member.user.email,
      email: member.user.email,
      role: member.role,
      joinedAt: member.createdAt,
    })),
    recentActivity: auditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      userName: log.user?.name ?? null,
      createdAt: log.createdAt,
    })),
    revenue: {
      total: Number(allInvoices._sum.total ?? 0) + Number(allPosPayments._sum.amount ?? 0),
      changePct: null,
    },
    todaysSales: todaysPmsSales + todaysPosSales,
    occupancy: { occupiedRooms: countByStatus('OCCUPIED'), totalRooms },
    roomStatus: {
      available: countByStatus('AVAILABLE'),
      occupied: countByStatus('OCCUPIED'),
      cleaning: countByStatus('CLEANING'),
      maintenance: countByStatus('MAINTENANCE') + countByStatus('OUT_OF_ORDER'),
    },
    reservations: upcomingReservations.map((r) => ({
      id: r.id,
      guestName: r.guest.name,
      checkIn: new Date(r.checkInDate).toLocaleDateString(),
      status: r.status,
    })),
    // PMS unpaid invoices only — an in-progress POS order isn't "pending
    // payment" the way an issued, unpaid hotel invoice is.
    pendingPayments: {
      count: unpaidInvoices._count,
      total: Number(unpaidInvoices._sum.total ?? 0),
    },
    revenueSeries,
    restaurantOrders: openOrders.map((order) => ({
      id: order.id,
      table: order.tables.map((t) => t.table.name).join(', ') || order.type,
      status: order.status,
      total: computeOrderTotals(order).subtotal,
    })),
    inventoryAlerts: lowStockItems
      .slice(0, 5)
      .map((item) => ({ id: item.id, item: item.name, quantity: item.totalQuantity })),
  };
}
