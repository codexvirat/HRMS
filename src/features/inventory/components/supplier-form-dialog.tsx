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

import { createSupplier } from '../actions/supplier.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function SupplierFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createSupplier, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add supplier</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add supplier</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="sup-name">Name</Label>
            <Input id="sup-name" name="name" placeholder="Fresh Farms Pvt Ltd" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="sup-contact">Contact name</Label>
              <Input id="sup-contact" name="contactName" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sup-phone">Phone</Label>
              <Input id="sup-phone" name="phone" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="sup-email">Email</Label>
              <Input id="sup-email" name="email" type="email" />
              {state?.fieldErrors?.email && (
                <p className="text-destructive text-xs">{state.fieldErrors.email[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sup-gst">GST number</Label>
              <Input id="sup-gst" name="gstNumber" />
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add supplier'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
