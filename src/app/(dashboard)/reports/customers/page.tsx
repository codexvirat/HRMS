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
import { getCustomerReport } from '@/features/reports/data/customer-report';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function CustomerReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const { range, toInput } = resolveDateRange(from, to);

  const report = await getCustomerReport(organizationId, range);

  const csvRows = report.topCustomers.map((c) => [
    c.name ?? c.phone,
    c.phone,
    c.totalSpend.toFixed(2),
    c.visitCount,
    c.tierName ?? '',
  ]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1.5">
          <p className="text-muted-foreground text-sm">New-customer window</p>
          <DateRangeFilter
            from={from ?? range.from.toISOString().slice(0, 10)}
            to={to ?? toInput.toISOString().slice(0, 10)}
          />
        </div>
        <CsvDownloadButton
          filename="customer-report.csv"
          headers={['Name', 'Phone', 'Lifetime spend', 'Visits', 'Tier']}
          rows={csvRows}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Total customers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{report.overview.totalCustomers}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Active coupons</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{report.overview.activeCouponsCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tier distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {report.overview.tierDistribution.length === 0 ? (
              <p className="text-muted-foreground text-sm">No membership tiers configured yet.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {report.overview.tierDistribution.map((entry) => (
                  <li
                    key={entry.tierId ?? 'unassigned'}
                    className="flex items-center justify-between"
                  >
                    <span>{entry.tierName}</span>
                    <Badge variant="secondary">{entry.count}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>New customers by week</CardTitle>
          </CardHeader>
          <CardContent>
            {report.newCustomersOverTime.length === 0 ? (
              <p className="text-muted-foreground text-sm">No new customers in this range.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {report.newCustomersOverTime.map((row) => (
                  <li key={row.period} className="flex items-center justify-between">
                    <span>{row.period}</span>
                    <Badge variant="secondary">{row.count}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Top customers by lifetime spend</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground mb-3 text-xs">
            Customer spend is a running lifetime total, not tracked per-transaction, so this ranking
            isn&apos;t scoped to the selected date range.
          </p>
          {report.topCustomers.length === 0 ? (
            <p className="text-muted-foreground text-sm">No customer spend recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead className="text-right">Visits</TableHead>
                  <TableHead className="text-right">Lifetime spend</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.topCustomers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.name ?? c.phone}</TableCell>
                    <TableCell className="text-muted-foreground">{c.tierName ?? '—'}</TableCell>
                    <TableCell className="text-right">{c.visitCount}</TableCell>
                    <TableCell className="text-right">${c.totalSpend.toFixed(2)}</TableCell>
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
