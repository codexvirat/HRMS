import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { AttendanceRow } from '@/features/payroll/components/attendance-row';
import { getAttendanceForDate } from '@/features/payroll/data/attendance';
import { getActiveEmployees } from '@/features/payroll/data/employees';

export default async function PayrollAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date: dateParam } = await searchParams;
  const organizationId = await requireActiveOrganizationId();

  const dateStr = dateParam ?? new Date().toISOString().slice(0, 10);
  const date = new Date(`${dateStr}T00:00:00.000Z`);

  const [employees, attendance] = await Promise.all([
    getActiveEmployees(organizationId),
    getAttendanceForDate(organizationId, date),
  ]);

  const attendanceByEmployee = new Map(attendance.map((record) => [record.employeeId, record]));

  return (
    <div className="grid gap-4">
      <form className="flex items-end gap-3" method="get">
        <div className="grid gap-1.5">
          <Label htmlFor="attendance-date">Date</Label>
          <Input id="attendance-date" name="date" type="date" defaultValue={dateStr} />
        </div>
        <Button type="submit" variant="outline">
          Go
        </Button>
      </form>

      {employees.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No active employees yet. Add employees on the Employees tab first.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead colSpan={3}>Attendance for {dateStr}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {employees.map((employee) => {
              const record = attendanceByEmployee.get(employee.id);
              return (
                <AttendanceRow
                  key={employee.id}
                  employeeId={employee.id}
                  employeeLabel={employee.member.user.name ?? employee.employeeCode}
                  date={dateStr}
                  existingStatus={record?.status ?? null}
                  existingNotes={record?.notes ?? null}
                />
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
