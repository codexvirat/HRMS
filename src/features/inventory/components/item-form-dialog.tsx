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

import { createInventoryItem } from '../actions/item.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function ItemFormDialog({
  categories,
  units,
}: {
  categories: { id: string; name: string }[];
  units: { id: string; name: string; symbol: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createInventoryItem, initialState);
  const canCreate = categories.length > 0 && units.length > 0;

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            disabled={!canCreate}
            title={canCreate ? undefined : 'Add a category and unit first'}
          >
            Add item
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add inventory item</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="item-sku">SKU</Label>
              <Input id="item-sku" name="sku" placeholder="FLR-001" required />
              {state?.fieldErrors?.sku && (
                <p className="text-destructive text-xs">{state.fieldErrors.sku[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="item-name">Name</Label>
              <Input id="item-name" name="name" placeholder="Refined flour" required />
              {state?.fieldErrors?.name && (
                <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="item-category">Category</Label>
              <Select name="categoryId" required>
                <SelectTrigger id="item-category" className="w-full">
                  <SelectValue placeholder="Select category" />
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
              <Label htmlFor="item-unit">Unit</Label>
              <Select name="unitId" required>
                <SelectTrigger id="item-unit" className="w-full">
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  {units.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name} ({u.symbol})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {state?.fieldErrors?.unitId && (
                <p className="text-destructive text-xs">{state.fieldErrors.unitId[0]}</p>
              )}
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="item-reorder">Reorder level</Label>
            <Input
              id="item-reorder"
              name="reorderLevel"
              type="number"
              step="0.01"
              min="0"
              defaultValue="0"
            />
            {state?.fieldErrors?.reorderLevel && (
              <p className="text-destructive text-xs">{state.fieldErrors.reorderLevel[0]}</p>
            )}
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
