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

import { createBankAccount } from '../actions/bank-account.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function BankAccountFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createBankAccount, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add bank account</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add bank account</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="bank-name">Account name</Label>
            <Input id="bank-name" name="name" placeholder="Main Operating Account" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="bank-bankname">Bank</Label>
              <Input id="bank-bankname" name="bankName" placeholder="HDFC Bank" required />
              {state?.fieldErrors?.bankName && (
                <p className="text-destructive text-xs">{state.fieldErrors.bankName[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="bank-acc-number">Account number</Label>
              <Input id="bank-acc-number" name="accountNumber" required />
              {state?.fieldErrors?.accountNumber && (
                <p className="text-destructive text-xs">{state.fieldErrors.accountNumber[0]}</p>
              )}
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="bank-opening">Opening balance</Label>
            <Input
              id="bank-opening"
              name="openingBalance"
              type="number"
              step="0.01"
              min="0"
              defaultValue="0"
            />
            {state?.fieldErrors?.openingBalance && (
              <p className="text-destructive text-xs">{state.fieldErrors.openingBalance[0]}</p>
            )}
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add bank account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
