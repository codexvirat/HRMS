import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { AiSubnav } from '@/features/ai/components/ai-subnav';

export default async function AiLayout({ children }: { children: React.ReactNode }) {
  // Same org-scoped tenancy guard as every other module (PMS, POS, Finance, CRM, Reports, Admin, Integrations).
  await requireActiveOrganizationId();

  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">AI</h1>
      </div>
      <AiSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
