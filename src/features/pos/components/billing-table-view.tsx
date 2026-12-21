'use client';

import { useEffect, useState } from 'react';
import { Bike, ShoppingBag, Users } from 'lucide-react';

import { cn } from '@/lib/utils';

import { cartTotals } from '../data/billing-cart';
import type { RunningOrder } from '../offline/billing-store';

function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
}

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/**
 * Floor view: every table at a glance. Free tables are plain; running
 * tables (KOT sent, not billed) are highlighted with their amount and how
 * long they've been seated. Takeaway / delivery tokens on hold are listed
 * too. One tap opens the order.
 */
export function BillingTableView({
  tables,
  runningOrders,
  money,
  onOpenTable,
  onOpenOrder,
  onNew,
}: {
  tables: { id: string; name: string; capacity: number }[];
  runningOrders: RunningOrder[];
  money: (value: number) => string;
  onOpenTable: (tableName: string) => void;
  onOpenOrder: (order: RunningOrder) => void;
  onNew: (type: 'TAKEAWAY' | 'DELIVERY') => void;
}) {
  const now = useNow();
  const byTable = new Map(
    runningOrders
      .filter((o) => o.orderType === 'DINE_IN' && o.tableLabel)
      .map((o) => [o.tableLabel.toLowerCase(), o]),
  );
  const tokens = runningOrders.filter((o) => !(o.orderType === 'DINE_IN' && o.tableLabel));
  const running = tables.filter((t) => byTable.has(t.name.toLowerCase())).length;
  const printedCount = tables.filter(
    (t) => byTable.get(t.name.toLowerCase())?.billPrintedAt,
  ).length;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onNew('TAKEAWAY')}
          className="flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500"
        >
          <ShoppingBag className="size-4" /> New takeaway
        </button>
        <button
          type="button"
          onClick={() => onNew('DELIVERY')}
          className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-500"
        >
          <Bike className="size-4" /> New delivery
        </button>
        <div className="text-muted-foreground ml-auto flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5">
            <span className="border-border size-3 rounded border" /> Free ({tables.length - running}
            )
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded bg-amber-500" /> Running ({running - printedCount})
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded bg-emerald-500" /> Bill printed ({printedCount})
          </span>
        </div>
      </div>

      {tables.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
          No tables yet — add them under POS → Tables to bill dine-in orders by table.
        </p>
      ) : (
        <section
          aria-label="Tables"
          className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3"
        >
          {tables.map((table) => {
            const order = byTable.get(table.name.toLowerCase());
            const total = order ? cartTotals(order.cart, null).total : 0;
            const items = order ? order.cart.reduce((s, l) => s + l.quantity, 0) : 0;
            return (
              <button
                key={table.id}
                type="button"
                onClick={() => (order ? onOpenOrder(order) : onOpenTable(table.name))}
                aria-label={`Table ${table.name}${
                  order ? (order.billPrintedAt ? ', bill printed' : ', running') : ', free'
                }`}
                className={cn(
                  'flex aspect-[5/4] flex-col justify-between rounded-xl border-2 p-3 text-left transition',
                  order?.billPrintedAt
                    ? 'border-emerald-500 bg-emerald-500/15 hover:bg-emerald-500/25'
                    : order
                      ? 'border-amber-500 bg-amber-500/15 hover:bg-amber-500/25'
                      : 'border-border bg-card hover:border-foreground/40 hover:bg-muted',
                )}
              >
                <div className="flex items-start justify-between">
                  <span className="text-xl font-bold">{table.name}</span>
                  <span className="text-muted-foreground flex items-center gap-1 text-xs">
                    <Users className="size-3" />
                    {table.capacity}
                  </span>
                </div>
                {order ? (
                  <div className="grid gap-0.5">
                    <span
                      className={cn(
                        'text-base font-semibold',
                        order.billPrintedAt
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400',
                      )}
                    >
                      {money(total)}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {items} item{items === 1 ? '' : 's'} · {minutesSince(order.createdAt, now)}{' '}
                      min
                    </span>
                  </div>
                ) : (
                  <span className="text-muted-foreground text-xs">Free</span>
                )}
              </button>
            );
          })}
        </section>
      )}

      {tokens.length > 0 && (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">Takeaway &amp; delivery on hold</h3>
          <div className="flex flex-wrap gap-2">
            {tokens.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => onOpenOrder(o)}
                className="rounded-lg border-2 border-amber-500 bg-amber-500/15 px-4 py-2 text-left text-sm hover:bg-amber-500/25"
              >
                <span className="block font-semibold">{o.label}</span>
                <span className="text-muted-foreground text-xs">
                  {money(cartTotals(o.cart, null).total)} · {minutesSince(o.createdAt, now)} min
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
