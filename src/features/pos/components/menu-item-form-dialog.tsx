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

import { createMenuItem } from '../actions/menu-item.action';
import type { ActionResult } from '../actions/action-result';
import { GST_RATES } from '../schemas/menu-billing.schema';

const initialState: ActionResult | null = null;

export function MenuItemFormDialog({ categories }: { categories: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createMenuItem, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button disabled={categories.length === 0}>Add item</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add menu item</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="mi-category">Category</Label>
            <Select name="categoryId" required>
              <SelectTrigger id="mi-category" className="w-full">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.fieldErrors?.categoryId && (
              <p className="text-destructive text-xs">{state.fieldErrors.categoryId[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mi-name">Name</Label>
            <Input id="mi-name" name="name" placeholder="Paneer Tikka" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mi-price">Price</Label>
            <Input id="mi-price" name="price" type="number" step="0.01" min="0" required />
            {state?.fieldErrors?.price && (
              <p className="text-destructive text-xs">{state.fieldErrors.price[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="mi-shortcode">Short code (optional)</Label>
              <Input id="mi-shortcode" name="shortCode" placeholder="PBM" className="uppercase" />
              {state?.fieldErrors?.shortCode && (
                <p className="text-destructive text-xs">{state.fieldErrors.shortCode[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="mi-gst">GST %</Label>
              <select
                id="mi-gst"
                name="gstRatePercent"
                defaultValue=""
                className="border-input dark:bg-input/30 h-8 w-full rounded-lg border bg-transparent px-2.5 text-sm"
              >
                <option value="">Org default</option>
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}%
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mi-description">Description</Label>
            <Textarea id="mi-description" name="description" rows={2} />
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add item'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
