import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { DateRangeFilter } from '@/features/finance/components/date-range-filter';
import { getGstReport } from '@/features/finance/data/reports';

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default async function GstReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();

  const fromDate = from ? new Date(from) : startOfMonth(new Date());
  const toDate = to ? new Date(to) : undefined;

  const report = await getGstReport(organizationId, { from: fromDate, to: toDate });

  return (
    <div className="grid gap-4">
      <DateRangeFilter from={from ?? fromDate.toISOString().slice(0, 10)} to={to} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Output tax (collected)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${report.outputTax.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Input tax (reclaimable)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${report.inputTax.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Net payable</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${report.netPayable.toFixed(2)}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
