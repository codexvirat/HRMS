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

import { createTable } from '../actions/table.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function TableFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createTable, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add table</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add table</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="table-name">Name</Label>
              <Input id="table-name" name="name" placeholder="T1" required />
              {state?.fieldErrors?.name && (
                <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="table-capacity">Capacity</Label>
              <Input id="table-capacity" name="capacity" type="number" min="1" required />
              {state?.fieldErrors?.capacity && (
                <p className="text-destructive text-xs">{state.fieldErrors.capacity[0]}</p>
              )}
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add table'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
