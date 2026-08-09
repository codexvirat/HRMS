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
import { EmployeeFormDialog } from '@/features/payroll/components/employee-form-dialog';
import { EmployeeStatusToggle } from '@/features/payroll/components/employee-status-toggle';
import { getEmployees, getMembersWithoutEmployee } from '@/features/payroll/data/employees';
import { formatCurrency } from '@/lib/format';

export default async function PayrollEmployeesPage() {
  const organizationId = await requireActiveOrganizationId();
  const [employees, members] = await Promise.all([
    getEmployees(organizationId),
    getMembersWithoutEmployee(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{employees.length} employees</p>
        <EmployeeFormDialog
          members={members.map((m) => ({ id: m.id, name: m.user.name, email: m.user.email }))}
        />
      </div>

      {employees.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No employees yet. Turn an org member into an employee to start tracking attendance and
          payroll for them.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Job title</TableHead>
              <TableHead>Employment</TableHead>
              <TableHead>Pay</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {employees.map((employee) => (
              <TableRow key={employee.id}>
                <TableCell className="font-medium">
                  {employee.member.user.name ?? employee.member.user.email}
                </TableCell>
                <TableCell>{employee.employeeCode}</TableCell>
                <TableCell>{employee.jobTitle}</TableCell>
                <TableCell>{employee.employmentType.replace('_', ' ')}</TableCell>
                <TableCell>
                  {formatCurrency(Number(employee.payRate))}
                  {employee.payType === 'HOURLY' ? ' / hr' : ' / mo'}
                </TableCell>
                <TableCell>
                  <Badge variant={employee.status === 'ACTIVE' ? 'secondary' : 'outline'}>
                    {employee.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <EmployeeStatusToggle employeeId={employee.id} status={employee.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
