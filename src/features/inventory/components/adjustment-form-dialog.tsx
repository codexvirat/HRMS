'use client';

import { useActionState, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

import { createStockAdjustment } from '../actions/stock-adjustment.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

const REASONS = ['WASTAGE', 'DAMAGE', 'EXPIRY', 'CORRECTION'] as const;

interface Line {
  itemId: string;
  quantity: string;
}

export function AdjustmentFormDialog({
  warehouses,
  items,
}: {
  warehouses: { id: string; name: string }[];
  items: { id: string; name: string; sku: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createStockAdjustment, initialState);
  const [reason, setReason] = useState<(typeof REASONS)[number]>('WASTAGE');
  const [direction, setDirection] = useState<'INCREASE' | 'DECREASE'>('DECREASE');
  const [lines, setLines] = useState<Line[]>([{ itemId: '', quantity: '1' }]);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
      setLines([{ itemId: '', quantity: '1' }]);
    }
  }, [state]);

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  function handleReasonChange(value: (typeof REASONS)[number] | null) {
    if (!value) return;
    setReason(value);
    if (value !== 'CORRECTION') {
      setDirection('DECREASE');
    }
  }

  const linesJson = JSON.stringify(lines.filter((line) => line.itemId));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button disabled={warehouses.length === 0}>New adjustment</Button>} />
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New stock adjustment</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <input type="hidden" name="linesJson" value={linesJson} />
          <input type="hidden" name="direction" value={direction} />

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="adj-warehouse">Warehouse</Label>
              <Select name="warehouseId" required>
                <SelectTrigger id="adj-warehouse" className="w-full">
                  <SelectValue placeholder="Select warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="adj-reason">Reason</Label>
              <Select name="reason" value={reason} onValueChange={handleReasonChange}>
                <SelectTrigger id="adj-reason" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REASONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {reason === 'CORRECTION' && (
            <div className="grid gap-1.5">
              <Label htmlFor="adj-direction">Direction</Label>
              <Select value={direction} onValueChange={(v) => setDirection(v as typeof direction)}>
                <SelectTrigger id="adj-direction" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DECREASE">Decrease stock</SelectItem>
                  <SelectItem value="INCREASE">Increase stock</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-2">
            <Label>Items</Label>
            {lines.map((line, index) => (
              <div key={index} className="flex items-end gap-2">
                <Select
                  value={line.itemId}
                  onValueChange={(value) => updateLine(index, { itemId: value ?? '' })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select item" />
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} ({item.sku})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  className="w-24"
                  value={line.quantity}
                  onChange={(e) => updateLine(index, { quantity: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
                  disabled={lines.length === 1}
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() => setLines((prev) => [...prev, { itemId: '', quantity: '1' }])}
            >
              Add item
            </Button>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="adj-notes">Notes</Label>
            <Textarea id="adj-notes" name="notes" rows={2} />
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Create adjustment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
