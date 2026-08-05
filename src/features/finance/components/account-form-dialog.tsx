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

import { createChartOfAccount, updateChartOfAccount } from '../actions/account.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface EditableAccount {
  id: string;
  code: string;
  name: string;
  type: string;
}

export function AccountFormDialog({ account }: { account?: EditableAccount }) {
  const [open, setOpen] = useState(false);
  const boundAction = account ? updateChartOfAccount.bind(null, account.id) : createChartOfAccount;
  const [state, formAction, pending] = useActionState(boundAction, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          account ? (
            <Button variant="ghost" size="sm">
              Edit
            </Button>
          ) : (
            <Button>Add account</Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{account ? 'Edit account' : 'Add account'}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="acc-code">Code</Label>
              <Input
                id="acc-code"
                name="code"
                placeholder="5100"
                defaultValue={account?.code}
                required
              />
              {state?.fieldErrors?.code && (
                <p className="text-destructive text-xs">{state.fieldErrors.code[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="acc-name">Name</Label>
              <Input
                id="acc-name"
                name="name"
                placeholder="Marketing Expense"
                defaultValue={account?.name}
                required
              />
              {state?.fieldErrors?.name && (
                <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
              )}
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="acc-type">Type</Label>
            <Select name="type" defaultValue={account?.type ?? 'EXPENSE'} required>
              <SelectTrigger id="acc-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ASSET">Asset</SelectItem>
                <SelectItem value="LIABILITY">Liability</SelectItem>
                <SelectItem value="EQUITY">Equity</SelectItem>
                <SelectItem value="INCOME">Income</SelectItem>
                <SelectItem value="EXPENSE">Expense</SelectItem>
              </SelectContent>
            </Select>
            {state?.fieldErrors?.type && (
              <p className="text-destructive text-xs">{state.fieldErrors.type[0]}</p>
            )}
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : account ? 'Save changes' : 'Add account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
