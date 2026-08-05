import Link from 'next/link';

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
import { getFinancialReport } from '@/features/reports/data/financial-report';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function FinancialReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const { range, toInput } = resolveDateRange(from, to);

  const report = await getFinancialReport(organizationId, range);

  const csvRows = [
    ...report.pnl.incomeByAccount.map((row) => ['Income', row.name, row.amount.toFixed(2)]),
    ...report.pnl.expenseByAccount.map((row) => ['Expense', row.name, row.amount.toFixed(2)]),
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DateRangeFilter
          from={from ?? range.from.toISOString().slice(0, 10)}
          to={to ?? toInput.toISOString().slice(0, 10)}
        />
        <CsvDownloadButton
          filename="financial-report.csv"
          headers={['Type', 'Account', 'Amount']}
          rows={csvRows}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Net profit</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold">${report.pnl.netProfit.toFixed(2)}</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Income ${report.pnl.totalIncome.toFixed(2)} · Expense $
            {report.pnl.totalExpense.toFixed(2)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Expenses by category</CardTitle>
        </CardHeader>
        <CardContent>
          {report.expensesByCategory.length === 0 ? (
            <p className="text-muted-foreground text-sm">No expenses recorded in this range.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.expensesByCategory.map((row) => (
                  <TableRow key={row.accountId}>
                    <TableCell>{row.accountName}</TableCell>
                    <TableCell className="text-right">${row.amount.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <p className="text-muted-foreground text-sm">
        Full profit &amp; loss detail lives on Finance&apos;s own{' '}
        <Link href="/finance/reports/pnl" className="text-foreground underline underline-offset-2">
          P&amp;L report
        </Link>
        .
      </p>
    </div>
  );
}
