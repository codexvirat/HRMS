import { notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { FinalizeRunButton } from '@/features/payroll/components/finalize-run-button';
import { MarkPaidButton } from '@/features/payroll/components/mark-paid-button';
import { PayslipDeductionsForm } from '@/features/payroll/components/payslip-deductions-form';
import { getPayrollRunById } from '@/features/payroll/data/payroll-runs';
import { formatCurrency } from '@/lib/format';

export default async function PayrollRunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const organizationId = await requireActiveOrganizationId();
  const run = await getPayrollRunById(organizationId, id);

  if (!run) {
    notFound();
  }

  const isDraft = run.status === 'DRAFT';
  const totalNetPay = run.payslips.reduce((sum, p) => sum + Number(p.netPay), 0);

  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">
            {new Date(run.periodStart).toLocaleDateString()} –{' '}
            {new Date(run.periodEnd).toLocaleDateString()}
          </h2>
          <Badge variant={run.status === 'FINALIZED' ? 'secondary' : 'outline'} className="mt-1">
            {run.status}
          </Badge>
        </div>
        {isDraft && <FinalizeRunButton runId={run.id} />}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payslips ({run.payslips.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {run.payslips.length === 0 ? (
            <p className="text-muted-foreground text-sm">No payslips in this run.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Present</TableHead>
                  <TableHead>Absent</TableHead>
                  <TableHead>Leave</TableHead>
                  <TableHead>Basic pay</TableHead>
                  <TableHead>Deductions</TableHead>
                  <TableHead>Net pay</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {run.payslips.map((payslip) => (
                  <TableRow key={payslip.id}>
                    <TableCell className="font-medium">
                      {payslip.employee.member.user.name ?? payslip.employee.employeeCode}
                    </TableCell>
                    <TableCell>{payslip.daysPresent}</TableCell>
                    <TableCell>{payslip.daysAbsent}</TableCell>
                    <TableCell>{payslip.daysOnLeave}</TableCell>
                    <TableCell>{formatCurrency(Number(payslip.basicPay))}</TableCell>
                    <TableCell>
                      <PayslipDeductionsForm
                        payslipId={payslip.id}
                        deductions={Number(payslip.deductions)}
                        editable={isDraft}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(Number(payslip.netPay))}
                    </TableCell>
                    <TableCell>
                      <Badge variant={payslip.status === 'PAID' ? 'secondary' : 'outline'}>
                        {payslip.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={`/api/payroll/payslips/${payslip.id}/pdf`}
                          className="text-primary text-sm hover:underline"
                        >
                          PDF
                        </a>
                        {!isDraft && payslip.status === 'UNPAID' && (
                          <MarkPaidButton payslipId={payslip.id} />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={6} className="text-right font-medium">
                    Total net pay
                  </TableCell>
                  <TableCell className="font-medium" colSpan={3}>
                    {formatCurrency(totalNetPay)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
