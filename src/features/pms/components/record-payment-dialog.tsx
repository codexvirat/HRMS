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

import { recordReservationInvoicePayment } from '../actions/invoice.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function RecordPaymentDialog({
  invoiceId,
  balance,
  bankAccounts,
}: {
  invoiceId: string;
  balance: number;
  bankAccounts: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const action = recordReservationInvoicePayment.bind(null, invoiceId);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [method, setMethod] = useState('CASH');
  const needsBankAccount = method === 'CARD' || method === 'BANK_TRANSFER';

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  if (balance <= 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm">Record payment</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="pay-amount">Amount</Label>
            <Input
              id="pay-amount"
              name="amount"
              type="number"
              step="0.01"
              min="0"
              defaultValue={balance.toFixed(2)}
              required
            />
            {state?.fieldErrors?.amount && (
              <p className="text-destructive text-xs">{state.fieldErrors.amount[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pay-method">Method</Label>
            <Select name="method" value={method} onValueChange={(v) => setMethod(v ?? 'CASH')}>
              <SelectTrigger id="pay-method" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH">Cash</SelectItem>
                <SelectItem value="CARD">Card</SelectItem>
                <SelectItem value="UPI">UPI</SelectItem>
                <SelectItem value="BANK_TRANSFER">Bank transfer</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {needsBankAccount && (
            <div className="grid gap-1.5">
              <Label htmlFor="pay-bank">Bank account</Label>
              <Select name="bankAccountId">
                <SelectTrigger id="pay-bank" className="w-full">
                  <SelectValue placeholder="Select bank account" />
                </SelectTrigger>
                <SelectContent>
                  {bankAccounts.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Recording...' : 'Record payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
