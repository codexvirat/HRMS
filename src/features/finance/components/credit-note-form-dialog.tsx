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

import { createCreditNote } from '../actions/credit-note.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function CreditNoteFormDialog({
  invoices,
  posOrders,
}: {
  invoices: { id: string; invoiceNumber: string }[];
  posOrders: { id: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createCreditNote, initialState);
  const [kind, setKind] = useState<'INVOICE' | 'POS_ORDER'>('INVOICE');

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add credit note</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add credit note</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="cn-kind">Applies to</Label>
            <Select
              value={kind}
              onValueChange={(value) => setKind((value as 'INVOICE' | 'POS_ORDER') ?? 'INVOICE')}
            >
              <SelectTrigger id="cn-kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="INVOICE">PMS invoice</SelectItem>
                <SelectItem value="POS_ORDER">POS order</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {kind === 'INVOICE' ? (
            <div className="grid gap-1.5">
              <Label htmlFor="cn-invoice">Invoice</Label>
              <Select name="invoiceId" required>
                <SelectTrigger id="cn-invoice" className="w-full">
                  <SelectValue placeholder="Select invoice" />
                </SelectTrigger>
                <SelectContent>
                  {invoices.map((invoice) => (
                    <SelectItem key={invoice.id} value={invoice.id}>
                      {invoice.invoiceNumber}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {state?.fieldErrors?.invoiceId && (
                <p className="text-destructive text-xs">{state.fieldErrors.invoiceId[0]}</p>
              )}
            </div>
          ) : (
            <div className="grid gap-1.5">
              <Label htmlFor="cn-order">POS order</Label>
              <Select name="posOrderId" required>
                <SelectTrigger id="cn-order" className="w-full">
                  <SelectValue placeholder="Select order" />
                </SelectTrigger>
                <SelectContent>
                  {posOrders.map((order) => (
                    <SelectItem key={order.id} value={order.id}>
                      {order.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="cn-amount">Amount</Label>
            <Input id="cn-amount" name="amount" type="number" step="0.01" min="0" required />
            {state?.fieldErrors?.amount && (
              <p className="text-destructive text-xs">{state.fieldErrors.amount[0]}</p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="cn-reason">Reason</Label>
            <Textarea id="cn-reason" name="reason" rows={2} required />
            {state?.fieldErrors?.reason && (
              <p className="text-destructive text-xs">{state.fieldErrors.reason[0]}</p>
            )}
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add credit note'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
