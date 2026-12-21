'use client';

import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

import { summarizeShift, type ShiftBill, type ShiftSummary } from '../data/billing-split';

/**
 * Counter day-end close: totals since the last close (from this device's
 * own bills, so it works offline), the cash count, and the variance.
 */
export function BillingDayEndDialog({
  bills,
  openedAt,
  money,
  onConfirm,
  onClose,
}: {
  bills: ShiftBill[];
  openedAt: string;
  money: (value: number) => string;
  onConfirm: (summary: ShiftSummary, note: string) => void;
  onClose: () => void;
}) {
  const [opening, setOpening] = useState('0');
  const [counted, setCounted] = useState('');
  const [note, setNote] = useState('');
  const countedValue = counted.trim() === '' ? null : Number(counted);
  const summary = useMemo(
    () => summarizeShift(bills, Number(opening) || 0, countedValue),
    [bills, opening, countedValue],
  );
  const row = (label: string, value: string, strong = false) => (
    <div className={strong ? 'flex justify-between font-semibold' : 'flex justify-between'}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Day-end close</DialogTitle>
        </DialogHeader>
        <p className="text-muted-foreground text-xs">
          Bills since {new Date(openedAt).toLocaleString()}. After closing, these bills can no
          longer be cancelled.
        </p>
        <div className="grid gap-1 text-sm">
          {row('Bills', String(summary.billCount))}
          {row('Cancelled', String(summary.cancelledCount))}
          {row('Net sales (excl. GST)', money(summary.netSales))}
          {row('GST', money(summary.taxTotal))}
          {row('Total sales', money(summary.grossSales), true)}
          {Object.entries(summary.paymentsByMethod).map(([m, v]) => (
            <div key={m}>{row(m, money(v))}</div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm">
            Opening cash (float)
            <Input
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
              inputMode="decimal"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Cash counted in drawer
            <Input
              value={counted}
              onChange={(e) => setCounted(e.target.value)}
              inputMode="decimal"
              autoFocus
            />
          </label>
        </div>
        <div className="grid gap-1 rounded-md border p-2 text-sm">
          {row('Expected cash', money(summary.expectedCash))}
          {summary.variance != null &&
            row(
              summary.variance === 0 ? 'Variance' : summary.variance < 0 ? 'Short by' : 'Excess',
              money(Math.abs(summary.variance)),
              true,
            )}
        </div>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional), e.g. reason for a shortage"
          aria-label="Day-end note"
        />
        <DialogFooter>
          <Button
            className="w-full"
            disabled={countedValue == null || !Number.isFinite(countedValue) || countedValue < 0}
            onClick={() => onConfirm(summary, note.trim())}
          >
            Close day &amp; print report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
