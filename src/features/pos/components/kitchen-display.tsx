'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { advanceKotStatus } from '../actions/kitchen.action';
import type { KitchenTicket } from '../data/running-orders';

const COLUMNS = [
  { status: 'PENDING', title: 'New', action: 'Start' },
  { status: 'PREPARING', title: 'Preparing', action: 'Ready' },
  { status: 'READY', title: 'Ready to serve', action: 'Served' },
] as const;

const REFRESH_MS = 8000;

function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
}

/**
 * Kitchen display: KOT tickets from every counter, by status, filterable by
 * station (Kitchen / Bar …). Refreshes itself every few seconds; tickets
 * waiting over 15 minutes turn red.
 */
export function KitchenDisplay({ tickets }: { tickets: KitchenTicket[] }) {
  const router = useRouter();
  const [station, setStation] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const t = setInterval(() => {
      setNow(Date.now());
      router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [router]);

  const stations = useMemo(() => [...new Set(tickets.map((t) => t.stationName))].sort(), [tickets]);
  const visible = station ? tickets.filter((t) => t.stationName === station) : tickets;

  function advance(id: string) {
    startTransition(async () => {
      const result = await advanceKotStatus(id);
      if (!result.success) toast.error(result.error ?? 'Could not update the ticket.');
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-1">
        <Button
          size="sm"
          variant={station === null ? 'default' : 'outline'}
          onClick={() => setStation(null)}
        >
          All stations
        </Button>
        {stations.map((s) => (
          <Button
            key={s}
            size="sm"
            variant={station === s ? 'default' : 'outline'}
            onClick={() => setStation(s)}
          >
            {s}
          </Button>
        ))}
        <span className="text-muted-foreground ml-auto text-xs">Updates every few seconds</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {COLUMNS.map((column) => {
          const items = visible.filter((t) => t.status === column.status);
          return (
            <section
              key={column.status}
              className="grid content-start gap-3"
              aria-label={column.title}
            >
              <h3 className="text-sm font-semibold">
                {column.title} ({items.length})
              </h3>
              {items.length === 0 && <p className="text-muted-foreground text-sm">Nothing here.</p>}
              {items.map((t) => {
                const mins = minutesSince(t.sentAt, now);
                return (
                  <article
                    key={t.id}
                    className={cn(
                      'bg-card grid gap-2 rounded-xl border-2 p-3 shadow-sm',
                      mins >= 15 && column.status !== 'READY' ? 'border-red-500' : 'border-border',
                    )}
                  >
                    <header className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold">
                          KOT #{t.kotNumber} · {t.orderLabel}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {t.stationName}
                          {t.billNumber ? ` · Bill ${t.billNumber}` : ''}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-semibold',
                          mins >= 15 ? 'bg-red-500/15 text-red-600 dark:text-red-400' : 'bg-muted',
                        )}
                      >
                        {mins} min
                      </span>
                    </header>
                    <ul className="grid gap-1">
                      {t.items.map((item, i) => (
                        <li
                          key={i}
                          className={cn(
                            'text-sm',
                            item.quantity < 0 && 'text-red-600 line-through dark:text-red-400',
                          )}
                        >
                          <span className="font-semibold">
                            {item.quantity < 0 ? `CANCEL ${-item.quantity}` : item.quantity} ×
                          </span>{' '}
                          {item.name}
                          {item.variantName ? ` (${item.variantName})` : ''}
                          {item.addons.length > 0 && (
                            <span className="text-muted-foreground block text-xs">
                              + {item.addons.join(', ')}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                    <Button size="sm" disabled={pending} onClick={() => advance(t.id)}>
                      {column.action}
                    </Button>
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
