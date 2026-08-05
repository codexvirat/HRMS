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
import { DateRangeFilter } from '@/features/finance/components/date-range-filter';
import { CsvDownloadButton } from '@/features/reports/components/csv-download-button';
import { getEmployeeReport } from '@/features/reports/data/employee-report';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function EmployeeReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const { range, toInput } = resolveDateRange(from, to);

  const report = await getEmployeeReport(organizationId, range);

  const csvRows = report.activity.map((row) => [
    row.name,
    row.email,
    row.actionCount,
    row.lastAction ? new Date(row.lastAction.createdAt).toISOString() : '',
  ]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1.5">
          <p className="text-muted-foreground text-sm">Activity window</p>
          <DateRangeFilter
            from={from ?? range.from.toISOString().slice(0, 10)}
            to={to ?? toInput.toISOString().slice(0, 10)}
          />
        </div>
        <CsvDownloadButton
          filename="employee-activity.csv"
          headers={['Name', 'Email', 'Action count', 'Last action at']}
          rows={csvRows}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Staff roster ({report.roster.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.roster.map((member) => (
                <TableRow key={member.memberId}>
                  <TableCell>{member.name}</TableCell>
                  <TableCell className="text-muted-foreground">{member.email}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="capitalize">
                      {member.role}
                    </Badge>
                  </TableCell>
                  <TableCell>{new Date(member.joinedAt).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activity in range</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground mb-3 text-xs">
            Action counts come from the audit log — this platform has no dedicated staff attendance
            or shift-tracking model, so this reflects recorded actions, not hours worked.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Actions</TableHead>
                <TableHead>Last action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.activity.map((row) => (
                <TableRow key={row.userId}>
                  <TableCell>{row.name}</TableCell>
                  <TableCell className="text-right">{row.actionCount}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {row.lastAction
                      ? `${row.lastAction.action} · ${new Date(row.lastAction.createdAt).toLocaleString()}`
                      : 'No activity in range'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
