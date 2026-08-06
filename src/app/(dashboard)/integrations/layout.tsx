import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { IntegrationsSubnav } from '@/features/integrations/components/integrations-subnav';

export default async function IntegrationsLayout({ children }: { children: React.ReactNode }) {
  // Same org-scoped tenancy guard as every other module (PMS, POS, Finance, CRM, Reports, Admin).
  await requireActiveOrganizationId();

  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Integrations</h1>
      </div>
      <IntegrationsSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
