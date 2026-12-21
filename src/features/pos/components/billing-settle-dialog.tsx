'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

import {
  normalizePayments,
  remainingToPay,
  validatePayments,
  type PaymentMethod,
  type PaymentRow,
} from '../data/billing-split';

export interface SettleResult {
  payments: PaymentRow[];
  print: boolean;
}

const METHODS: { method: PaymentMethod; label: string }[] = [
  { method: 'CASH', label: 'Cash' },
  { method: 'UPI', label: 'UPI' },
  { method: 'CARD', label: 'Card' },
];

/**
 * The one place a bill gets paid and closed. Opening it never closes
 * anything — the order stays open until the cashier confirms here, so an
 * order can't be finished by accident while items are still being added.
 */
export function BillingSettleDialog({
  title,
  total,
  money,
  onConfirm,
  onClose,
}: {
  title: string;
  total: number;
  money: (value: number) => string;
  onConfirm: (result: SettleResult) => void;
  onClose: () => void;
}) {
  const [method, setMethod] = useState<PaymentMethod | 'SPLIT'>('CASH');
  const [tendered, setTendered] = useState('');
  const [rows, setRows] = useState<{ method: PaymentMethod; amount: string }[]>([
    { method: 'CASH', amount: String(total) },
  ]);

  const splitRows = rows.map((r) => ({ method: r.method, amount: Number(r.amount) || 0 }));
  const splitError = method === 'SPLIT' ? validatePayments(splitRows, total) : null;
  const change = method === 'CASH' && Number(tendered) > 0 ? Number(tendered) - total : 0;
  const short = method === 'CASH' && Number(tendered) > 0 && Number(tendered) < total;

  function confirm(print: boolean) {
    if (splitError || short) return;
    onConfirm({
      payments: method === 'SPLIT' ? normalizePayments(splitRows) : [{ method, amount: total }],
      print,
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Settle {title}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            confirm(true);
          }}
        >
          <div className="bg-muted rounded-xl p-4 text-center">
            <p className="text-muted-foreground text-xs uppercase">Amount to collect</p>
            <p className="text-4xl font-bold tracking-tight" data-testid="settle-total">
              {money(total)}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Payment method">
            {[...METHODS, { method: 'SPLIT' as const, label: 'Split' }].map((m) => (
              <button
                key={m.method}
                type="button"
                role="radio"
                aria-checked={method === m.method}
                onClick={() => setMethod(m.method)}
                className={cn(
                  'rounded-lg border-2 py-2.5 text-sm font-semibold transition',
                  method === m.method
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'hover:bg-muted',
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          {method === 'CASH' && (
            <div className="grid gap-1">
              <Input
                value={tendered}
                onChange={(e) => setTendered(e.target.value)}
                placeholder="Cash received (optional)"
                inputMode="decimal"
                aria-label="Cash received"
                autoFocus
              />
              {change > 0 && (
                <p className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                  Return {money(change)}
                </p>
              )}
              {short && (
                <p className="text-destructive text-sm">
                  {money(total - Number(tendered))} more needed — or use Split.
                </p>
              )}
            </div>
          )}

          {method === 'SPLIT' && (
            <div className="grid gap-2 text-sm">
              {rows.map((row, i) => (
                <div key={i} className="flex gap-2">
                  <select
                    aria-label={`Payment ${i + 1} method`}
                    value={row.method}
                    onChange={(e) =>
                      setRows((rs) =>
                        rs.map((r, j) =>
                          j === i ? { ...r, method: e.target.value as PaymentMethod } : r,
                        ),
                      )
                    }
                    className="border-input rounded-md border bg-transparent px-2"
                  >
                    {METHODS.map((m) => (
                      <option key={m.method} value={m.method}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={row.amount}
                    onChange={(e) =>
                      setRows((rs) =>
                        rs.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)),
                      )
                    }
                    inputMode="decimal"
                    aria-label={`Payment ${i + 1} amount`}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                  >
                    ×
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="justify-self-start"
                onClick={() =>
                  setRows((rs) => [
                    ...rs,
                    {
                      method: 'UPI',
                      amount: String(
                        remainingToPay(
                          rs.map((r) => ({ method: r.method, amount: Number(r.amount) || 0 })),
                          total,
                        ),
                      ),
                    },
                  ])
                }
              >
                Add payment
              </Button>
              <p
                className={cn('text-xs', splitError ? 'text-destructive' : 'text-muted-foreground')}
              >
                {splitError ?? 'Payments match the total.'}
              </p>
            </div>
          )}

          <DialogFooter className="grid grid-cols-2 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={Boolean(splitError) || short}
              onClick={() => confirm(false)}
            >
              Settle
            </Button>
            <button
              type="submit"
              disabled={Boolean(splitError) || short}
              className="h-11 rounded-lg bg-emerald-600 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-40"
            >
              Settle &amp; Print (Enter)
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
