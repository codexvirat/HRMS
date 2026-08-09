import { NextResponse } from 'next/server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { parseOrgSettings } from '@/features/admin/data/org-settings';
import { canManagePayroll } from '@/features/payroll/data/permissions';
import { getPayslipForPdf } from '@/features/payroll/data/payroll-runs';
import { renderPayslipPdf } from '@/features/payroll/data/payslip-pdf';
import { fail } from '@/lib/api-response';

/**
 * Session-authenticated (not API-key) download endpoint — same pattern as
 * src/app/api/pms/invoices/[id]/pdf/route.ts, plus a payroll-specific
 * permission check since payslips are salary data.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return fail('FORBIDDEN', 'You do not have permission to view payroll data.', undefined, 403);
  }
  const { id } = await params;

  const payslip = await getPayslipForPdf(organizationId, id);
  if (!payslip) {
    return fail('NOT_FOUND', 'Payslip not found', undefined, 404);
  }

  const { currency } = parseOrgSettings(payslip.organization.settings);
  const buffer = await renderPayslipPdf({
    organizationName: payslip.organization.name,
    currency: currency ?? 'USD',
    employeeName: payslip.employee.member.user.name ?? payslip.employee.employeeCode,
    employeeCode: payslip.employee.employeeCode,
    jobTitle: payslip.employee.jobTitle,
    periodStart: payslip.payrollRun.periodStart,
    periodEnd: payslip.payrollRun.periodEnd,
    daysPresent: payslip.daysPresent,
    daysAbsent: payslip.daysAbsent,
    daysOnLeave: payslip.daysOnLeave,
    hoursWorked: payslip.hoursWorked !== null ? Number(payslip.hoursWorked) : null,
    basicPay: Number(payslip.basicPay),
    deductions: Number(payslip.deductions),
    netPay: Number(payslip.netPay),
    status: payslip.status,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="payslip-${payslip.employee.employeeCode}-${payslip.payrollRun.periodStart.toISOString().slice(0, 10)}.pdf"`,
    },
  });
}
