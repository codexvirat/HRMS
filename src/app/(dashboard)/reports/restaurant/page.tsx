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
import { getRestaurantReport } from '@/features/reports/data/pos-metrics';
import { resolveDateRange } from '@/features/reports/lib/date-range';

function formatHour(hour: number): string {
  const period = hour < 12 ? 'AM' : 'PM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:00 ${period}`;
}

export default async function RestaurantReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const { range, toInput } = resolveDateRange(from, to);

  const report = await getRestaurantReport(organizationId, range);
  const busyHours = report.peakHours.filter((h) => h.count > 0);

  const csvRows = report.salesByCategory.map((row) => [
    row.categoryName,
    row.quantity,
    row.revenue.toFixed(2),
  ]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DateRangeFilter
          from={from ?? range.from.toISOString().slice(0, 10)}
          to={to ?? toInput.toISOString().slice(0, 10)}
        />
        <CsvDownloadButton
          filename="restaurant-report.csv"
          headers={['Category', 'Quantity', 'Revenue']}
          rows={csvRows}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{report.orderCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Average order value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${report.averageOrderValue.toFixed(2)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sales by category</CardTitle>
          </CardHeader>
          <CardContent>
            {report.salesByCategory.length === 0 ? (
              <p className="text-muted-foreground text-sm">No paid orders in this range.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.salesByCategory.map((row) => (
                    <TableRow key={row.categoryId}>
                      <TableCell>{row.categoryName}</TableCell>
                      <TableCell className="text-right">{row.quantity}</TableCell>
                      <TableCell className="text-right">${row.revenue.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order type breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {report.orderTypeBreakdown.length === 0 ? (
              <p className="text-muted-foreground text-sm">No paid orders in this range.</p>
            ) : (
              <ul className="grid gap-3">
                {report.orderTypeBreakdown.map((row) => (
                  <li key={row.type} className="flex items-center justify-between text-sm">
                    <Badge variant="secondary" className="capitalize">
                      {row.type.replace('_', ' ').toLowerCase()}
                    </Badge>
                    <span>
                      {row.count} orders · ${row.revenue.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Peak hours</CardTitle>
        </CardHeader>
        <CardContent>
          {busyHours.length === 0 ? (
            <p className="text-muted-foreground text-sm">No paid orders in this range.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hour (UTC)</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {busyHours.map((row) => (
                  <TableRow key={row.hour}>
                    <TableCell>{formatHour(row.hour)}</TableCell>
                    <TableCell className="text-right">{row.count}</TableCell>
                    <TableCell className="text-right">${row.revenue.toFixed(2)}</TableCell>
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
