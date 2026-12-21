import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import type { ShiftSummary } from '@/features/pos/data/billing-split';
import { getDayEndReport } from '@/features/pos/data/day-end-report';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const METHODS = ['CASH', 'UPI', 'CARD', 'OTHER'] as const;

function SummaryCells({ s }: { s: ShiftSummary }) {
  return (
    <>
      <TableCell>{s.billCount}</TableCell>
      <TableCell>{s.cancelledCount}</TableCell>
      <TableCell>{inr.format(s.netSales)}</TableCell>
      <TableCell>{inr.format(s.taxTotal)}</TableCell>
      <TableCell>{inr.format(s.discountTotal)}</TableCell>
      {METHODS.map((m) => (
        <TableCell key={m}>{inr.format(s.paymentsByMethod[m] ?? 0)}</TableCell>
      ))}
      <TableCell className="font-medium">{inr.format(s.grossSales)}</TableCell>
    </>
  );
}

/**
 * Day-end report: every counter's sales for a day (org time zone), the
 * bills cancelled that day with reasons, and the cash counts counters
 * submitted at close with their variance.
 */
export default async function DayEndPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const organizationId = await requireActiveOrganizationId();
  const { day } = await searchParams;
  const report = await getDayEndReport(organizationId, day);
  const time = (d: Date | null) =>
    d
      ? new Intl.DateTimeFormat('en-IN', { timeZone: report.timeZone, timeStyle: 'short' }).format(
          d,
        )
      : '—';

  return (
    <div className="grid gap-6">
      <form className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <label htmlFor="day" className="text-muted-foreground text-xs">
            Day ({report.timeZone})
          </label>
          <Input id="day" name="day" type="date" defaultValue={report.day} className="w-44" />
        </div>
        <Button type="submit" variant="outline">
          Show
        </Button>
        <Button variant="ghost" nativeButton={false} render={<Link href="/pos/day-end" />}>
          Today
        </Button>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Sales on {report.day}</CardTitle>
        </CardHeader>
        <CardContent>
          {report.groups.length === 0 ? (
            <p className="text-muted-foreground text-sm">No bills on this day.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Counter</TableHead>
                  <TableHead>Bills</TableHead>
                  <TableHead>Cancelled</TableHead>
                  <TableHead>Net (excl. GST)</TableHead>
                  <TableHead>GST</TableHead>
                  <TableHead>Discounts</TableHead>
                  <TableHead>Cash</TableHead>
                  <TableHead>UPI</TableHead>
                  <TableHead>Card</TableHead>
                  <TableHead>Other</TableHead>
                  <TableHead>Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.groups.map((g) => (
                  <TableRow key={g.key}>
                    <TableCell className="font-medium">{g.label}</TableCell>
                    <SummaryCells s={g.summary} />
                  </TableRow>
                ))}
                <TableRow className="font-semibold">
                  <TableCell>All counters</TableCell>
                  <SummaryCells s={report.total} />
                </TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cash counts at close</CardTitle>
        </CardHeader>
        <CardContent>
          {report.closes.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No counter closed its day on this date. Counters close from the Billing screen →
              Day-end close.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Counter</TableHead>
                  <TableHead>Shift</TableHead>
                  <TableHead>Bills</TableHead>
                  <TableHead>Sales</TableHead>
                  <TableHead>Expected cash</TableHead>
                  <TableHead>Counted</TableHead>
                  <TableHead>Variance</TableHead>
                  <TableHead>Closed by</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.closes.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.device}</TableCell>
                    <TableCell>
                      {time(c.openedAt)} – {time(c.closedAt)}
                    </TableCell>
                    <TableCell>{c.billCount}</TableCell>
                    <TableCell>{inr.format(c.grossSales)}</TableCell>
                    <TableCell>{inr.format(c.expectedCash)}</TableCell>
                    <TableCell>{inr.format(c.countedCash)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          Math.abs(c.variance) < 0.01
                            ? 'secondary'
                            : c.variance < 0
                              ? 'destructive'
                              : 'outline'
                        }
                      >
                        {c.variance > 0 ? '+' : ''}
                        {inr.format(c.variance)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {c.closedBy ?? '—'}
                      {c.note && <p className="text-muted-foreground text-xs">{c.note}</p>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cancelled bills</CardTitle>
        </CardHeader>
        <CardContent>
          {report.cancelled.length === 0 ? (
            <p className="text-muted-foreground text-sm">None.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>By</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.cancelled.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono">{c.billNumber ?? '—'}</TableCell>
                    <TableCell>{inr.format(c.total)}</TableCell>
                    <TableCell>{c.reason ?? '—'}</TableCell>
                    <TableCell>{c.cancelledBy ?? '—'}</TableCell>
                    <TableCell>{time(c.cancelledAt)}</TableCell>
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
