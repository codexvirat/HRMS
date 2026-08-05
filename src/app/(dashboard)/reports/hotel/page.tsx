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
import { getHotelReport } from '@/features/reports/data/hotel-metrics';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function HotelReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const { range, toInput } = resolveDateRange(from, to);

  const report = await getHotelReport(organizationId, range);

  const csvRows = report.revenueByRoomType.map((row) => [
    row.roomTypeName,
    row.occupiedNights,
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
          filename="hotel-report.csv"
          headers={['Room type', 'Occupied nights', 'Revenue']}
          rows={csvRows}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Occupancy rate</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{report.occupancyRate.toFixed(1)}%</p>
            <p className="text-muted-foreground mt-1 text-xs">
              {report.occupiedRoomNights} of {report.availableRoomNights} room-nights
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>ADR</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${report.adr.toFixed(2)}</p>
            <p className="text-muted-foreground mt-1 text-xs">Average daily rate</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>RevPAR</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${report.revPar.toFixed(2)}</p>
            <p className="text-muted-foreground mt-1 text-xs">Revenue per available room</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Revenue by room type — ${report.roomRevenue.toFixed(2)}</CardTitle>
        </CardHeader>
        <CardContent>
          {report.revenueByRoomType.length === 0 ? (
            <p className="text-muted-foreground text-sm">No occupied stays in this range.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Room type</TableHead>
                  <TableHead className="text-right">Occupied nights</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.revenueByRoomType.map((row) => (
                  <TableRow key={row.roomTypeId}>
                    <TableCell>{row.roomTypeName}</TableCell>
                    <TableCell className="text-right">{row.occupiedNights}</TableCell>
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
