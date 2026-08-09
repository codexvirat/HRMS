import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { NewPayrollRunDialog } from '@/features/payroll/components/new-payroll-run-dialog';
import { getPayrollRuns } from '@/features/payroll/data/payroll-runs';

export default async function PayrollRunsPage() {
  const organizationId = await requireActiveOrganizationId();
  const runs = await getPayrollRuns(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{runs.length} payroll runs</p>
        <NewPayrollRunDialog />
      </div>

      {runs.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No payroll runs yet. Mark some attendance, then generate your first run.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead>Payslips</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {runs.map((run) => (
              <TableRow key={run.id}>
                <TableCell className="font-medium">
                  {new Date(run.periodStart).toLocaleDateString()} –{' '}
                  {new Date(run.periodEnd).toLocaleDateString()}
                </TableCell>
                <TableCell>{run._count.payslips}</TableCell>
                <TableCell>
                  <Badge variant={run.status === 'FINALIZED' ? 'secondary' : 'outline'}>
                    {run.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Link href={`/payroll/runs/${run.id}`} className="text-primary hover:underline">
                    View
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
