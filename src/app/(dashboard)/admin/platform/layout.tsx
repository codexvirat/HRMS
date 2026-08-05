import { requirePlatformAdmin } from '@/core/infrastructure/auth/session';
import { PlatformSubnav } from '@/features/platform-admin/components/platform-subnav';

export default async function PlatformAdminLayout({ children }: { children: React.ReactNode }) {
  // Platform-wide super admin — NOT scoped to any single organization.
  // Gated on User.isPlatformAdmin, completely separate from the org-scoped
  // /admin pages' membership guard above.
  await requirePlatformAdmin();

  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Platform Admin</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage every organization on the platform.
        </p>
      </div>
      <PlatformSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
