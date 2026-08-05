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

import { createTaxRate } from '../actions/tax-rate.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function TaxRateFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createTaxRate, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add tax rate</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add tax rate</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="tax-name">Name</Label>
            <Input id="tax-name" name="name" placeholder="GST 18%" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tax-rate">Rate (%)</Label>
            <Input
              id="tax-rate"
              name="ratePercent"
              type="number"
              step="0.01"
              min="0"
              max="100"
              required
            />
            {state?.fieldErrors?.ratePercent && (
              <p className="text-destructive text-xs">{state.fieldErrors.ratePercent[0]}</p>
            )}
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add tax rate'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
