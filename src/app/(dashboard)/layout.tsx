import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { getCurrentSession } from '@/core/infrastructure/auth/session';
import { AppSidebar } from '@/features/dashboard/components/app-sidebar';
import { DashboardTopbar } from '@/features/dashboard/components/dashboard-topbar';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Only used to conditionally show the Platform Admin nav entry — every
  // page under (dashboard) still does its own real auth guard
  // (requireSession/requireActiveOrganizationId/requirePlatformAdmin), so an
  // unauthenticated request here just renders the sidebar without the
  // section rather than needing to redirect.
  const session = await getCurrentSession();

  return (
    <SidebarProvider>
      <AppSidebar isPlatformAdmin={Boolean(session?.user.isPlatformAdmin)} />
      <SidebarInset>
        <DashboardTopbar />
        <main className="flex-1">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
