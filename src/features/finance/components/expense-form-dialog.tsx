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

import { createExpense } from '../actions/expense.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function ExpenseFormDialog({
  categories,
  suppliers,
  taxRates,
  bankAccounts,
  receiptsEnabled,
}: {
  categories: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  taxRates: { id: string; name: string; ratePercent: number }[];
  bankAccounts: { id: string; name: string }[];
  receiptsEnabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createExpense, initialState);
  const [method, setMethod] = useState('CASH');
  const needsBankAccount = method === 'CARD' || method === 'BANK_TRANSFER';
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
      setMethod('CASH');
    }
  }, [state]);

  const canCreate = categories.length > 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            disabled={!canCreate}
            title={canCreate ? undefined : 'Add an expense category account first'}
          >
            Record expense
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record expense</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4" encType="multipart/form-data">
          <div className="grid gap-1.5">
            <Label htmlFor="exp-description">Description</Label>
            <Input
              id="exp-description"
              name="description"
              placeholder="Electricity bill"
              required
            />
            {state?.fieldErrors?.description && (
              <p className="text-destructive text-xs">{state.fieldErrors.description[0]}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="exp-category">Category</Label>
              <Select name="categoryAccountId" required>
                <SelectTrigger id="exp-category" className="w-full">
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
              {state?.fieldErrors?.categoryAccountId && (
                <p className="text-destructive text-xs">{state.fieldErrors.categoryAccountId[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="exp-supplier">Supplier (optional)</Label>
              <Select name="supplierId">
                <SelectTrigger id="exp-supplier" className="w-full">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="exp-amount">Amount</Label>
              <Input id="exp-amount" name="amount" type="number" step="0.01" min="0" required />
              {state?.fieldErrors?.amount && (
                <p className="text-destructive text-xs">{state.fieldErrors.amount[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="exp-date">Date</Label>
              <Input id="exp-date" name="expenseDate" type="date" defaultValue={today} required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="exp-taxrate">Tax rate (optional)</Label>
              <Select name="taxRateId">
                <SelectTrigger id="exp-taxrate" className="w-full">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  {taxRates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} ({t.ratePercent}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="exp-taxamount">Tax amount</Label>
              <Input
                id="exp-taxamount"
                name="taxAmount"
                type="number"
                step="0.01"
                min="0"
                defaultValue="0"
              />
              {state?.fieldErrors?.taxAmount && (
                <p className="text-destructive text-xs">{state.fieldErrors.taxAmount[0]}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="exp-method">Payment method</Label>
              <Select name="method" value={method} onValueChange={(v) => setMethod(v ?? 'CASH')}>
                <SelectTrigger id="exp-method" className="w-full">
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
                <Label htmlFor="exp-bank">Bank account</Label>
                <Select name="bankAccountId">
                  <SelectTrigger id="exp-bank" className="w-full">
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
                {state?.fieldErrors?.bankAccountId && (
                  <p className="text-destructive text-xs">{state.fieldErrors.bankAccountId[0]}</p>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="exp-receipt">Receipt (optional)</Label>
            <Input
              id="exp-receipt"
              name="receipt"
              type="file"
              accept="image/*,.pdf"
              disabled={!receiptsEnabled}
            />
            {!receiptsEnabled && (
              <p className="text-muted-foreground text-xs">
                File storage isn&apos;t configured — see Integrations to enable receipt uploads.
              </p>
            )}
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Record expense'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
