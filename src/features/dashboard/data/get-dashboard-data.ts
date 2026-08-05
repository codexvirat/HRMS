import { prisma } from '@/core/infrastructure/db/prisma';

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
  // The metrics below have no backing data source yet — Hotel PMS (Phase 4),
  // Restaurant POS (Phase 5), Inventory ERP (Phase 6), and Finance (Phase 7)
  // will populate these for real. Kept as an honest zero/empty state rather
  // than fabricated numbers.
  revenue: { total: number; changePct: number | null };
  todaysSales: number;
  occupancy: { occupiedRooms: number; totalRooms: number };
  roomStatus: { available: number; occupied: number; cleaning: number; maintenance: number };
  reservations: { id: string; guestName: string; checkIn: string; status: string }[];
  restaurantOrders: { id: string; table: string; status: string; total: number }[];
  inventoryAlerts: { id: string; item: string; quantity: number }[];
  pendingPayments: { count: number; total: number };
  revenueSeries: { date: string; revenue: number }[];
}

export async function getDashboardData(organizationId: string): Promise<DashboardData> {
  const [organization, members, auditLogs] = await Promise.all([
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
  ]);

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
    revenue: { total: 0, changePct: null },
    todaysSales: 0,
    occupancy: { occupiedRooms: 0, totalRooms: 0 },
    roomStatus: { available: 0, occupied: 0, cleaning: 0, maintenance: 0 },
    reservations: [],
    restaurantOrders: [],
    inventoryAlerts: [],
    pendingPayments: { count: 0, total: 0 },
    revenueSeries: [],
  };
}
