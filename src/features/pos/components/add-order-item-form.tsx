'use client';

import { useActionState } from 'react';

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

import { formatMoney } from '@/lib/money';

import { addOrderItem } from '../actions/order.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface MenuItemOption {
  id: string;
  name: string;
  price: number;
  category: { name: string };
}

export function AddOrderItemForm({
  orderId,
  menuItems,
}: {
  orderId: string;
  menuItems: MenuItemOption[];
}) {
  const action = addOrderItem.bind(null, orderId);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div className="grid min-w-48 flex-1 gap-1.5">
        <Label htmlFor="item-menu-item">Item</Label>
        <Select
          name="menuItemId"
          required
          items={menuItems.map((item) => ({
            value: item.id,
            label: `${item.name} — ${formatMoney(item.price)}`,
          }))}
        >
          <SelectTrigger id="item-menu-item" className="w-full">
            <SelectValue placeholder="Select an item" />
          </SelectTrigger>
          <SelectContent>
            {menuItems.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name} — {formatMoney(item.price)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid w-24 gap-1.5">
        <Label htmlFor="item-quantity">Qty</Label>
        <Input id="item-quantity" name="quantity" type="number" min="1" defaultValue={1} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? 'Adding...' : 'Add item'}
      </Button>
      {state?.error && <p className="text-destructive w-full text-sm">{state.error}</p>}
    </form>
  );
}
