import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { generateTallyXml } from '@/features/integrations/actions/tally-export.action';
import { DateRangeFilter } from '@/features/finance/components/date-range-filter';
import { getAccountingExportLogs } from '@/features/integrations/data/accounting-export-logs';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function IntegrationsAccountingPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();

  const { toInput, range } = resolveDateRange(from, to);
  const fromParam = from ?? range.from.toISOString().slice(0, 10);
  const toParam = to ?? toInput.toISOString().slice(0, 10);

  const [preview, exportLogs] = await Promise.all([
    generateTallyXml(organizationId, range),
    getAccountingExportLogs(organizationId),
  ]);

  const downloadHref = `/api/integrations/tally-export?from=${fromParam}&to=${toParam}`;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Tally (XML import)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <p className="text-muted-foreground text-sm">
            Generates a Tally Prime/ERP 9-compatible XML document from this date range&apos;s
            journal entries. Import it via Tally&apos;s File &gt; Import &gt; Vouchers. No cloud API
            or credentials needed — this runs entirely from your own ledger data.
          </p>
          <DateRangeFilter from={fromParam} to={toParam} />
          <div className="flex items-center justify-between rounded-md border p-3">
            <p className="text-sm">
              {preview.success
                ? `${preview.voucherCount} voucher${preview.voucherCount === 1 ? '' : 's'} in this range`
                : (preview.error ?? 'Could not generate preview.')}
            </p>
            <Button render={<a href={downloadHref} />}>Download Tally XML</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Zoho Books</CardTitle>
          <Badge variant="outline">Requires OAuth setup — not yet connected</Badge>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            Zoho Books sync requires a Zoho OAuth application and per-organization authorization —
            not something this environment can complete without a developer console application to
            Zoho. The adapter shape exists for when those credentials are available; no export can
            run until then.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Export history</CardTitle>
        </CardHeader>
        <CardContent>
          {exportLogs.length === 0 ? (
            <p className="text-muted-foreground text-sm">No exports generated yet.</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {exportLogs.map((log) => (
                <li key={log.id} className="flex items-center justify-between">
                  <span>
                    {log.provider} · {log.format} ·{' '}
                    {new Date(log.dateRangeFrom).toLocaleDateString()} –{' '}
                    {new Date(log.dateRangeTo).toLocaleDateString()}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
