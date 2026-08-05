import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { DateRangeFilter } from '@/features/finance/components/date-range-filter';
import { CsvDownloadButton } from '@/features/reports/components/csv-download-button';
import { getTaxReport } from '@/features/reports/data/financial-report';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function TaxReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const { range, toInput } = resolveDateRange(from, to);

  const report = await getTaxReport(organizationId, range);

  const csvRows = [
    ['Output tax (collected)', report.outputTax.toFixed(2)],
    ['Input tax (reclaimable)', report.inputTax.toFixed(2)],
    ['Net payable', report.netPayable.toFixed(2)],
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DateRangeFilter
          from={from ?? range.from.toISOString().slice(0, 10)}
          to={to ?? toInput.toISOString().slice(0, 10)}
        />
        <CsvDownloadButton
          filename="tax-report.csv"
          headers={['Metric', 'Amount']}
          rows={csvRows}
        />
      </div>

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
