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

import { createShiftTemplate } from '../actions/shift.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function ShiftTemplateFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createShiftTemplate, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add shift</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add shift template</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="shift-name">Name</Label>
            <Input id="shift-name" name="name" placeholder="Morning" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="shift-start">Start time</Label>
              <Input id="shift-start" name="startTime" type="time" required />
              {state?.fieldErrors?.startTime && (
                <p className="text-destructive text-xs">{state.fieldErrors.startTime[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="shift-end">End time</Label>
              <Input id="shift-end" name="endTime" type="time" required />
              {state?.fieldErrors?.endTime && (
                <p className="text-destructive text-xs">{state.fieldErrors.endTime[0]}</p>
              )}
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add shift'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
