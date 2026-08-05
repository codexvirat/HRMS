'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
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

import {
  createPurchaseOrder,
  type CreatePurchaseOrderResult,
} from '../actions/purchase-order.action';

const initialState: CreatePurchaseOrderResult | null = null;

interface Line {
  itemId: string;
  quantity: string;
  unitCost: string;
}

export function PurchaseOrderForm({
  suppliers,
  items,
}: {
  suppliers: { id: string; name: string }[];
  items: { id: string; name: string; sku: string }[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createPurchaseOrder, initialState);
  const [lines, setLines] = useState<Line[]>([{ itemId: '', quantity: '1', unitCost: '0' }]);

  useEffect(() => {
    if (state?.success && state.poId) {
      router.push(`/inventory/purchase-orders/${state.poId}`);
    }
  }, [state, router]);

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  function addLine() {
    setLines((prev) => [...prev, { itemId: '', quantity: '1', unitCost: '0' }]);
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  const linesJson = JSON.stringify(
    lines
      .filter((line) => line.itemId)
      .map((line) => ({ itemId: line.itemId, quantity: line.quantity, unitCost: line.unitCost })),
  );

  return (
    <form action={formAction} className="grid max-w-2xl gap-4">
      <input type="hidden" name="linesJson" value={linesJson} />

      <div className="grid gap-1.5">
        <Label htmlFor="po-supplier">Supplier</Label>
        <Select name="supplierId" required>
          <SelectTrigger id="po-supplier" className="w-full">
            <SelectValue placeholder="Select a supplier" />
          </SelectTrigger>
          <SelectContent>
            {suppliers.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {state?.fieldErrors?.supplierId && (
          <p className="text-destructive text-xs">{state.fieldErrors.supplierId[0]}</p>
        )}
      </div>

      <div className="grid gap-2">
        <Label>Line items</Label>
        {lines.map((line, index) => (
          <div key={index} className="flex items-end gap-2">
            <div className="grid flex-1 gap-1.5">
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
            </div>
            <Input
              type="number"
              step="0.01"
              min="0"
              className="w-28"
              placeholder="Qty"
              value={line.quantity}
              onChange={(e) => updateLine(index, { quantity: e.target.value })}
            />
            <Input
              type="number"
              step="0.01"
              min="0"
              className="w-28"
              placeholder="Unit cost"
              value={line.unitCost}
              onChange={(e) => updateLine(index, { unitCost: e.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => removeLine(index)}
              disabled={lines.length === 1}
            >
              Remove
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addLine} className="w-fit">
          Add line
        </Button>
        {state?.fieldErrors?.lines && (
          <p className="text-destructive text-xs">{state.fieldErrors.lines[0]}</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="po-notes">Notes</Label>
        <Textarea id="po-notes" name="notes" rows={2} />
      </div>

      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? 'Creating...' : 'Create purchase order'}
      </Button>
    </form>
  );
}
