import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { getBills } from '@/features/pos/data/bills';

const TYPE_LABEL = { DINE_IN: 'Dine-in', TAKEAWAY: 'Takeaway', DELIVERY: 'Delivery' } as const;

/** All bills of a day — search by bill number, phone or name; open one for details. */
export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; q?: string }>;
}) {
  const organizationId = await requireActiveOrganizationId();
  const { day, q } = await searchParams;
  const data = await getBills(organizationId, { day, q });
  const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: data.currency });
  const time = new Intl.DateTimeFormat('en-IN', { timeZone: data.timeZone, timeStyle: 'short' });
  const active = data.bills.filter((b) => b.status === 'PAID');
  const sales = active.reduce((s, b) => s + b.total, 0);

  return (
    <div className="grid gap-4">
      <form className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <label htmlFor="day" className="text-muted-foreground text-xs">
            Day
          </label>
          <Input id="day" name="day" type="date" defaultValue={data.day} className="w-44" />
        </div>
        <div className="grid gap-1">
          <label htmlFor="q" className="text-muted-foreground text-xs">
            Search
          </label>
          <Input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Bill no., phone or name"
            className="w-64"
          />
        </div>
        <Button type="submit" variant="outline">
          Show
        </Button>
        <div className="ml-auto flex gap-6 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Bills</p>
            <p className="text-lg font-semibold">{active.length}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Sales</p>
            <p className="text-lg font-semibold">{money.format(sales)}</p>
          </div>
        </div>
      </form>

      {data.bills.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No bills on this day.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bill</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Paid by</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.bills.map((b) => (
              <TableRow key={b.id} className={b.status === 'CANCELLED' ? 'opacity-60' : undefined}>
                <TableCell className="font-mono text-xs">
                  <Link href={`/pos/orders/${b.id}`} className="hover:underline">
                    {b.billNumber ?? `#${b.id.slice(-6).toUpperCase()}`}
                  </Link>
                </TableCell>
                <TableCell>{time.format(b.at)}</TableCell>
                <TableCell>
                  {TYPE_LABEL[b.type]}
                  {b.table ? ` · ${b.table}` : ''}
                </TableCell>
                <TableCell>{b.customer ?? '—'}</TableCell>
                <TableCell className="text-right">{b.items}</TableCell>
                <TableCell className="text-right font-medium">{money.format(b.total)}</TableCell>
                <TableCell>{b.methods.join(' + ') || '—'}</TableCell>
                <TableCell>
                  <Badge
                    variant={
                      b.status === 'PAID'
                        ? 'secondary'
                        : b.status === 'CANCELLED'
                          ? 'destructive'
                          : 'outline'
                    }
                    title={b.cancelReason ?? undefined}
                  >
                    {b.status === 'PAID' ? 'Paid' : b.status === 'CANCELLED' ? 'Cancelled' : 'Open'}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
