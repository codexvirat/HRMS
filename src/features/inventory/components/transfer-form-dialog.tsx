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

import { createStockTransfer } from '../actions/stock-transfer.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface Line {
  itemId: string;
  quantity: string;
}

export function TransferFormDialog({
  warehouses,
  items,
}: {
  warehouses: { id: string; name: string }[];
  items: { id: string; name: string; sku: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createStockTransfer, initialState);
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

  const linesJson = JSON.stringify(lines.filter((line) => line.itemId));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button disabled={warehouses.length < 2}>New transfer</Button>} />
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New stock transfer</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <input type="hidden" name="linesJson" value={linesJson} />

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="transfer-from">From</Label>
              <Select name="fromWarehouseId" required>
                <SelectTrigger id="transfer-from" className="w-full">
                  <SelectValue placeholder="Source" />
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
              <Label htmlFor="transfer-to">To</Label>
              <Select name="toWarehouseId" required>
                <SelectTrigger id="transfer-to" className="w-full">
                  <SelectValue placeholder="Destination" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {state?.fieldErrors?.toWarehouseId && (
                <p className="text-destructive text-xs">{state.fieldErrors.toWarehouseId[0]}</p>
              )}
            </div>
          </div>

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
            <Label htmlFor="transfer-notes">Notes</Label>
            <Textarea id="transfer-notes" name="notes" rows={2} />
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Transferring...' : 'Create transfer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
