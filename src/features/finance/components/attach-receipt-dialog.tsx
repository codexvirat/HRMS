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

import { attachExpenseReceipt } from '../actions/expense.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function AttachReceiptDialog({ expenseId }: { expenseId: string }) {
  const [open, setOpen] = useState(false);
  const action = attachExpenseReceipt.bind(null, expenseId);
  const [state, formAction, pending] = useActionState(action, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="ghost" size="sm">
            Attach receipt
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Attach receipt</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4" encType="multipart/form-data">
          <div className="grid gap-1.5">
            <Label htmlFor="attach-receipt">File</Label>
            <Input id="attach-receipt" name="receipt" type="file" accept="image/*,.pdf" required />
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Uploading...' : 'Upload'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
