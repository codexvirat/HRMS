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
import {
  deleteShiftTemplate,
  removeShiftAssignment,
} from '@/features/payroll/actions/shift.action';
import { AssignShiftForm } from '@/features/payroll/components/assign-shift-form';
import { ShiftTemplateFormDialog } from '@/features/payroll/components/shift-template-form-dialog';
import { getActiveEmployees } from '@/features/payroll/data/employees';
import { getShiftAssignmentsForRange, getShiftTemplates } from '@/features/payroll/data/shifts';
import { DeleteButton } from '@/components/shared/delete-button';

function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const diff = (day + 6) % 7; // Monday-start week
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - diff);
  return start;
}

export default async function PayrollShiftsPage() {
  const organizationId = await requireActiveOrganizationId();

  const weekStart = startOfWeek(new Date());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  const [shiftTemplates, employees, assignments] = await Promise.all([
    getShiftTemplates(organizationId),
    getActiveEmployees(organizationId),
    getShiftAssignmentsForRange(organizationId, weekStart, weekEnd),
  ]);

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Shift templates</CardTitle>
          <ShiftTemplateFormDialog />
        </CardHeader>
        <CardContent>
          {shiftTemplates.length === 0 ? (
            <p className="text-muted-foreground text-sm">No shift templates yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {shiftTemplates.map((shift) => (
                <Badge key={shift.id} variant="secondary" className="gap-2 py-1">
                  {shift.name} ({shift.startTime}–{shift.endTime})
                  <DeleteButton
                    action={deleteShiftTemplate.bind(null, shift.id)}
                    confirmMessage={`Delete shift "${shift.name}"?`}
                    label="×"
                  />
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Assign a shift</CardTitle>
        </CardHeader>
        <CardContent>
          <AssignShiftForm
            employees={employees.map((e) => ({
              id: e.id,
              label: `${e.member.user.name ?? e.member.user.email} (${e.employeeCode})`,
            }))}
            shiftTemplates={shiftTemplates}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            This week ({weekStart.toLocaleDateString()} – {weekEnd.toLocaleDateString()})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {assignments.length === 0 ? (
            <p className="text-muted-foreground text-sm">No shifts assigned this week.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Shift</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((assignment) => (
                  <TableRow key={assignment.id}>
                    <TableCell>{new Date(assignment.date).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {assignment.employee.member.user.name ?? assignment.employee.employeeCode}
                    </TableCell>
                    <TableCell>
                      {assignment.shiftTemplate.name} ({assignment.shiftTemplate.startTime}–
                      {assignment.shiftTemplate.endTime})
                    </TableCell>
                    <TableCell className="text-right">
                      <DeleteButton
                        action={removeShiftAssignment.bind(null, assignment.id)}
                        confirmMessage="Remove this shift assignment?"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
