import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { ensureDefaultAccounts } from '@/features/finance/actions/journal.action';
import { FinanceSubnav } from '@/features/finance/components/finance-subnav';

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  // Seeded lazily on every Finance page load rather than once at
  // organization creation — createMany + skipDuplicates makes repeat calls
  // free, and this way an org that never opens Finance never gets rows it
  // doesn't need.
  const organizationId = await requireActiveOrganizationId();
  await ensureDefaultAccounts(organizationId);

  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Finance</h1>
      </div>
      <FinanceSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
