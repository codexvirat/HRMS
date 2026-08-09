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

import { createGuest } from '../actions/guest.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function GuestFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createGuest, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add guest</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add guest</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="guest-name">Name</Label>
            <Input id="guest-name" name="name" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="guest-email">Email</Label>
              <Input id="guest-email" name="email" type="email" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="guest-phone">Phone</Label>
              <Input id="guest-phone" name="phone" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="guest-id-type">ID type</Label>
              <Input id="guest-id-type" name="idProofType" placeholder="Passport" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="guest-id-number">ID number</Label>
              <Input id="guest-id-number" name="idProofNumber" />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="guest-gstin">GSTIN (optional, for B2B invoices)</Label>
            <Input id="guest-gstin" name="gstin" placeholder="27AAAAA0000A1Z5" maxLength={15} />
            {state?.fieldErrors?.gstin && (
              <p className="text-destructive text-xs">{state.fieldErrors.gstin[0]}</p>
            )}
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add guest'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
