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

import { computeBill, type BillDiscount } from '../data/bill-math';
import type { CartLine } from '../data/billing-cart';
import {
  initialAllocation,
  splitCart,
  splitDiscount,
  validateSplit,
  type PaymentMethod,
} from '../data/billing-split';

export interface SplitResult {
  carts: CartLine[][];
  discounts: (BillDiscount | null)[];
  methods: PaymentMethod[];
}

/**
 * Split one order into 2–6 bills by assigning item quantities to each bill
 * (e.g. 4 chai → 2 + 2). Every bill gets its own number and payment method.
 */
export function BillingSplitDialog({
  cart,
  discount,
  money,
  onConfirm,
  onClose,
}: {
  cart: CartLine[];
  discount: BillDiscount | null;
  money: (value: number) => string;
  onConfirm: (result: SplitResult) => void;
  onClose: () => void;
}) {
  const [billCount, setBillCount] = useState(2);
  const [allocation, setAllocation] = useState(() => initialAllocation(cart, 2));
  const [methods, setMethods] = useState<PaymentMethod[]>(['CASH', 'CASH']);

  function changeCount(count: number) {
    setBillCount(count);
    setAllocation((current) =>
      current.map((row, i) => {
        const kept = row.slice(0, count);
        while (kept.length < count) kept.push(0);
        // Units from removed bills go back to bill 1.
        const removed = row.slice(count).reduce((s, q) => s + q, 0);
        kept[0] += removed;
        return kept.length ? kept : [cart[i].quantity];
      }),
    );
    setMethods((m) => Array.from({ length: count }, (_, i) => m[i] ?? 'CASH'));
  }

  function move(lineIndex: number, bill: number, delta: number) {
    setAllocation((current) =>
      current.map((row, i) => {
        if (i !== lineIndex) return row;
        const next = [...row];
        if (delta > 0) {
          // Take one unit from the first other bill that has some.
          const from = next.findIndex((q, b) => b !== bill && q > 0);
          if (from === -1) return row;
          next[from] -= 1;
          next[bill] += 1;
        } else {
          if (next[bill] === 0 || bill === 0) return row;
          next[bill] -= 1;
          next[0] += 1;
        }
        return next;
      }),
    );
  }

  const error = validateSplit(cart, allocation);
  const preview = useMemo(() => {
    const carts = splitCart(cart, allocation);
    const subtotals = carts.map((c) => computeBill(c).subtotal);
    const discounts = splitDiscount(discount, subtotals);
    return { carts, discounts, totals: carts.map((c, i) => computeBill(c, discounts[i]).total) };
  }, [cart, allocation, discount]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Split bill</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2 text-sm">
          <span>Number of bills</span>
          {[2, 3, 4, 5, 6].map((n) => (
            <Button
              key={n}
              size="sm"
              variant={billCount === n ? 'default' : 'outline'}
              onClick={() => changeCount(n)}
            >
              {n}
            </Button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground text-left text-xs">
                <th className="py-1">Item</th>
                {Array.from({ length: billCount }, (_, b) => (
                  <th key={b} className="py-1 text-center">
                    Bill {b + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cart.map((line, i) => (
                <tr key={line.key} className="border-t">
                  <td className="py-1.5">
                    {line.name}
                    {line.variantName ? ` (${line.variantName})` : ''} × {line.quantity}
                  </td>
                  {Array.from({ length: billCount }, (_, b) => (
                    <td key={b} className="py-1.5">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Remove ${line.name} from bill ${b + 1}`}
                          onClick={() => move(i, b, -1)}
                          disabled={b === 0 || allocation[i][b] === 0}
                        >
                          −
                        </Button>
                        <span className="w-5 text-center" data-testid={`split-${i}-${b}`}>
                          {allocation[i][b]}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Add ${line.name} to bill ${b + 1}`}
                          onClick={() => move(i, b, 1)}
                          disabled={allocation[i][b] === line.quantity}
                        >
                          +
                        </Button>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t font-medium">
                <td className="py-1.5">Total</td>
                {preview.totals.map((t, b) => (
                  <td key={b} className="py-1.5 text-center">
                    {money(t)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-1.5">Payment</td>
                {methods.map((m, b) => (
                  <td key={b} className="py-1.5 text-center">
                    <select
                      aria-label={`Payment for bill ${b + 1}`}
                      value={m}
                      onChange={(e) =>
                        setMethods((ms) =>
                          ms.map((x, j) => (j === b ? (e.target.value as PaymentMethod) : x)),
                        )
                      }
                      className="border-input rounded-md border bg-transparent px-1 py-0.5 text-xs"
                    >
                      <option value="CASH">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="CARD">Card</option>
                    </select>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        {error && <p className="text-muted-foreground text-sm">{error}</p>}
        <DialogFooter>
          <Button
            className="w-full"
            disabled={Boolean(error) || preview.totals.some((t) => t <= 0)}
            onClick={() =>
              onConfirm({ carts: preview.carts, discounts: preview.discounts, methods })
            }
          >
            Save {billCount} bills &amp; print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
