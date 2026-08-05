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
import { getInventoryReport } from '@/features/reports/data/inventory-report';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function InventoryReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const { range, toInput } = resolveDateRange(from, to);

  const report = await getInventoryReport(organizationId, range);

  const csvRows = report.topConsumed.map((row) => [row.itemName, row.sku, row.quantityOut]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DateRangeFilter
          from={from ?? range.from.toISOString().slice(0, 10)}
          to={to ?? toInput.toISOString().slice(0, 10)}
        />
        <CsvDownloadButton
          filename="inventory-report.csv"
          headers={['Item', 'SKU', 'Quantity consumed']}
          rows={csvRows}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Total stock value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${report.valuation.total.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Below reorder level</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{report.lowStockItems.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Stock in</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{report.movement.totalIn.toFixed(2)}</p>
            <p className="text-muted-foreground mt-1 text-xs">Units received in range</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Stock out</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{report.movement.totalOut.toFixed(2)}</p>
            <p className="text-muted-foreground mt-1 text-xs">Units consumed in range</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Low stock alerts</CardTitle>
          </CardHeader>
          <CardContent>
            {report.lowStockItems.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nothing below its reorder level.</p>
            ) : (
              <ul className="grid gap-3">
                {report.lowStockItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between text-sm">
                    <span>
                      {item.name} <span className="text-muted-foreground text-xs">{item.sku}</span>
                    </span>
                    <Badge variant="destructive">
                      {item.totalQuantity} {item.unitSymbol} left
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top consumed items</CardTitle>
          </CardHeader>
          <CardContent>
            {report.topConsumed.length === 0 ? (
              <p className="text-muted-foreground text-sm">No stock consumed in this range.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Qty consumed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.topConsumed.map((row) => (
                    <TableRow key={row.itemId}>
                      <TableCell>
                        {row.itemName}{' '}
                        <span className="text-muted-foreground text-xs">{row.sku}</span>
                      </TableCell>
                      <TableCell className="text-right">{row.quantityOut}</TableCell>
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
