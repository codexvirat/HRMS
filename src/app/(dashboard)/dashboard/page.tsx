import { redirect } from 'next/navigation';

import { prisma } from '@/core/infrastructure/db/prisma';
import { requireSession } from '@/core/infrastructure/auth/session';
import { AccountSetupCard } from '@/features/dashboard/components/account-setup-card';
import { InventoryAlertsCard } from '@/features/dashboard/components/inventory-alerts-card';
import { RecentActivityCard } from '@/features/dashboard/components/recent-activity-card';
import { ReservationsCard } from '@/features/dashboard/components/reservations-card';
import { RestaurantOrdersCard } from '@/features/dashboard/components/restaurant-orders-card';
import { RevenueChartCard } from '@/features/dashboard/components/revenue-chart-card';
import { RoomStatusCard } from '@/features/dashboard/components/room-status-card';
import { StaffCard } from '@/features/dashboard/components/staff-card';
import { StatCards } from '@/features/dashboard/components/stat-cards';
import { getDashboardData } from '@/features/dashboard/data/get-dashboard-data';

async function resolveActiveOrganizationId(userId: string, sessionOrgId?: string | null) {
  if (sessionOrgId) return sessionOrgId;

  // Sessions created before an active org was set (or edge cases where the
  // client hasn't called setActive yet) fall back to the user's first org.
  const membership = await prisma.member.findFirst({
    where: { userId },
    orderBy: { createdAt: 'asc' },
  });
  return membership?.organizationId ?? null;
}

export default async function DashboardPage() {
  const session = await requireSession();
  const { user } = session;

  const organizationId = await resolveActiveOrganizationId(
    user.id,
    (session.session as { activeOrganizationId?: string | null }).activeOrganizationId,
  );

  if (!organizationId) {
    redirect('/register');
  }

  const data = await getDashboardData(organizationId);

  return (
    <div className="grid gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome, {user.name}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{data.organizationName}</p>
      </div>

      <AccountSetupCard
        emailVerified={user.emailVerified}
        twoFactorEnabled={Boolean(user.twoFactorEnabled)}
      />

      <StatCards data={data} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueChartCard series={data.revenueSeries} />
        </div>
        <RoomStatusCard roomStatus={data.roomStatus} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ReservationsCard reservations={data.reservations} />
        <RestaurantOrdersCard orders={data.restaurantOrders} />
        <InventoryAlertsCard alerts={data.inventoryAlerts} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <StaffCard staff={data.staff} />
        <RecentActivityCard activity={data.recentActivity} />
      </div>
    </div>
  );
}
