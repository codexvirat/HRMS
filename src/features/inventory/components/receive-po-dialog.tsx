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

import { receivePurchaseOrder } from '../actions/purchase-order.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface ReceiveLine {
  poItemId: string;
  itemName: string;
  orderedQuantity: number;
  quantity: string;
  unitCost: string;
  batchNo: string;
  expiryDate: string;
}

export function ReceivePoDialog({
  poId,
  warehouses,
  poItems,
}: {
  poId: string;
  warehouses: { id: string; name: string }[];
  poItems: { id: string; itemName: string; quantity: number; unitCost: number }[];
}) {
  const [open, setOpen] = useState(false);
  const receiveAction = receivePurchaseOrder.bind(null, poId);
  const [state, formAction, pending] = useActionState(receiveAction, initialState);
  const [lines, setLines] = useState<ReceiveLine[]>(() =>
    poItems.map((item) => ({
      poItemId: item.id,
      itemName: item.itemName,
      orderedQuantity: item.quantity,
      quantity: String(item.quantity),
      unitCost: String(item.unitCost),
      batchNo: '',
      expiryDate: '',
    })),
  );

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  function updateLine(index: number, patch: Partial<ReceiveLine>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  const linesJson = JSON.stringify(
    lines
      .filter((line) => Number(line.quantity) > 0)
      .map((line) => ({
        poItemId: line.poItemId,
        orderedQuantity: line.orderedQuantity,
        quantity: line.quantity,
        unitCost: line.unitCost,
        batchNo: line.batchNo,
        expiryDate: line.expiryDate,
      })),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button disabled={warehouses.length === 0}>Receive</Button>} />
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Receive purchase order</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <input type="hidden" name="linesJson" value={linesJson} />

          <div className="grid gap-1.5">
            <Label htmlFor="receive-warehouse">Warehouse</Label>
            <Select name="warehouseId" required>
              <SelectTrigger id="receive-warehouse" className="w-full">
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
            {state?.fieldErrors?.warehouseId && (
              <p className="text-destructive text-xs">{state.fieldErrors.warehouseId[0]}</p>
            )}
          </div>

          <div className="grid gap-3">
            {lines.map((line, index) => (
              <div key={line.poItemId} className="grid gap-2 rounded-lg border p-3">
                <p className="text-sm font-medium">
                  {line.itemName}{' '}
                  <span className="text-muted-foreground">(ordered {line.orderedQuantity})</span>
                </p>
                <div className="grid grid-cols-4 gap-2">
                  <div className="grid gap-1">
                    <Label className="text-xs">Quantity</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max={line.orderedQuantity}
                      value={line.quantity}
                      onChange={(e) => updateLine(index, { quantity: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Unit cost</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.unitCost}
                      onChange={(e) => updateLine(index, { unitCost: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Batch no.</Label>
                    <Input
                      value={line.batchNo}
                      onChange={(e) => updateLine(index, { batchNo: e.target.value })}
                      placeholder="B-001"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Expiry</Label>
                    <Input
                      type="date"
                      value={line.expiryDate}
                      onChange={(e) => updateLine(index, { expiryDate: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {state?.fieldErrors?.lines && (
            <p className="text-destructive text-xs">{state.fieldErrors.lines[0]}</p>
          )}
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Receiving...' : 'Confirm receipt'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
