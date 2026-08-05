import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { DateRangeFilter } from '@/features/finance/components/date-range-filter';
import { RevenueBarChart } from '@/features/reports/components/revenue-bar-chart';
import { getReportsOverview } from '@/features/reports/data/overview';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function ReportsOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const { range, toInput } = resolveDateRange(from, to);

  const overview = await getReportsOverview(organizationId, range);

  return (
    <div className="grid gap-6">
      <DateRangeFilter
        from={from ?? range.from.toISOString().slice(0, 10)}
        to={to ?? toInput.toISOString().slice(0, 10)}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Combined revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${overview.combinedRevenue.toFixed(2)}</p>
            <p className="text-muted-foreground mt-1 text-xs">Hotel + Restaurant</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Occupancy rate</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{overview.occupancyRate.toFixed(1)}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Average order value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${overview.averageOrderValue.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Active customers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{overview.activeCustomers}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Revenue by day</CardTitle>
        </CardHeader>
        <CardContent>
          {overview.dailyRevenue.every((d) => d.revenue === 0) ? (
            <p className="text-muted-foreground text-sm">No revenue recorded in this range.</p>
          ) : (
            <RevenueBarChart data={overview.dailyRevenue} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
