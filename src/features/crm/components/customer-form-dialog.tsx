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

import { createCustomer, updateCustomer } from '../actions/customer.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

function toDateInputValue(date: Date | string | null | undefined): string {
  if (!date) return '';
  return new Date(date).toISOString().slice(0, 10);
}

export function CustomerFormDialog({
  customer,
  trigger,
}: {
  customer?: {
    id: string;
    phone: string;
    name: string | null;
    email: string | null;
    dateOfBirth: Date | string | null;
    anniversaryDate: Date | string | null;
  };
  trigger?: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const action = customer ? updateCustomer.bind(null, customer.id) : createCustomer;
  const [state, formAction, pending] = useActionState(action, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger ?? <Button>Add customer</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{customer ? 'Edit customer' : 'Add customer'}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="cust-phone">Phone</Label>
              <Input id="cust-phone" name="phone" defaultValue={customer?.phone} required />
              {state?.fieldErrors?.phone && (
                <p className="text-destructive text-xs">{state.fieldErrors.phone[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cust-name">Name</Label>
              <Input id="cust-name" name="name" defaultValue={customer?.name ?? ''} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cust-email">Email</Label>
            <Input id="cust-email" name="email" type="email" defaultValue={customer?.email ?? ''} />
            {state?.fieldErrors?.email && (
              <p className="text-destructive text-xs">{state.fieldErrors.email[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="cust-dob">Date of birth</Label>
              <Input
                id="cust-dob"
                name="dateOfBirth"
                type="date"
                defaultValue={toDateInputValue(customer?.dateOfBirth)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cust-anniv">Anniversary</Label>
              <Input
                id="cust-anniv"
                name="anniversaryDate"
                type="date"
                defaultValue={toDateInputValue(customer?.anniversaryDate)}
              />
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : customer ? 'Save changes' : 'Add customer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
