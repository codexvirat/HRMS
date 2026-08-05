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
import { getProfitAndLoss } from '@/features/finance/data/reports';

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default async function ProfitAndLossPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();

  const fromDate = from ? new Date(from) : startOfMonth(new Date());
  const toDate = to ? new Date(to) : undefined;

  const report = await getProfitAndLoss(organizationId, { from: fromDate, to: toDate });

  return (
    <div className="grid gap-4">
      <DateRangeFilter from={from ?? fromDate.toISOString().slice(0, 10)} to={to} />

      <Card>
        <CardHeader>
          <CardTitle>Net profit</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold">${report.netProfit.toFixed(2)}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Income — ${report.totalIncome.toFixed(2)}</CardTitle>
          </CardHeader>
          <CardContent>
            {report.incomeByAccount.length === 0 ? (
              <p className="text-muted-foreground text-sm">No income in this range.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Account</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.incomeByAccount.map((row) => (
                    <TableRow key={row.accountId}>
                      <TableCell>{row.name}</TableCell>
                      <TableCell className="text-right">${row.amount.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Expenses — ${report.totalExpense.toFixed(2)}</CardTitle>
          </CardHeader>
          <CardContent>
            {report.expenseByAccount.length === 0 ? (
              <p className="text-muted-foreground text-sm">No expenses in this range.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Account</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.expenseByAccount.map((row) => (
                    <TableRow key={row.accountId}>
                      <TableCell>{row.name}</TableCell>
                      <TableCell className="text-right">${row.amount.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
