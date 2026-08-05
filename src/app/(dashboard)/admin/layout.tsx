import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { AdminSubnav } from '@/features/admin/components/admin-subnav';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Org-scoped admin — same tenancy guard as every other module (PMS, POS,
  // Finance, CRM, Reports). The separate, higher-privilege platform-admin
  // console lives under /admin/platform with its own requirePlatformAdmin()
  // guard in that route group's own layout.
  await requireActiveOrganizationId();

  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
      </div>
      <AdminSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
