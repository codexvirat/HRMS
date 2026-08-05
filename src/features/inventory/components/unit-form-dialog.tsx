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

import { createUnitOfMeasure } from '../actions/unit.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function UnitFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createUnitOfMeasure, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline">Add unit</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add unit of measure</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="unit-name">Name</Label>
              <Input id="unit-name" name="name" placeholder="Kilogram" required />
              {state?.fieldErrors?.name && (
                <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="unit-symbol">Symbol</Label>
              <Input id="unit-symbol" name="symbol" placeholder="kg" required />
              {state?.fieldErrors?.symbol && (
                <p className="text-destructive text-xs">{state.fieldErrors.symbol[0]}</p>
              )}
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add unit'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
