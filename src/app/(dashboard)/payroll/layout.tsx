import { redirect } from 'next/navigation';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { canManagePayroll } from '@/features/payroll/data/permissions';
import { PayrollSubnav } from '@/features/payroll/components/payroll-subnav';

export default async function PayrollLayout({ children }: { children: React.ReactNode }) {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    redirect('/dashboard');
  }

  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Payroll</h1>
      </div>
      <PayrollSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
