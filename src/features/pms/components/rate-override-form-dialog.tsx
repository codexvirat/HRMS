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

import { createRateOverride } from '../actions/rate-override.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function RateOverrideFormDialog({
  roomTypes,
}: {
  roomTypes: { id: string; name: string; baseRate: number }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createRateOverride, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button disabled={roomTypes.length === 0}>Add rate override</Button>}
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add date-based rate</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="ro-room-type">Room type</Label>
            <Select name="roomTypeId" required>
              <SelectTrigger id="ro-room-type" className="w-full">
                <SelectValue placeholder="Select a room type" />
              </SelectTrigger>
              <SelectContent>
                {roomTypes.map((rt) => (
                  <SelectItem key={rt.id} value={rt.id}>
                    {rt.name} (base ${Number(rt.baseRate).toFixed(2)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.fieldErrors?.roomTypeId && (
              <p className="text-destructive text-xs">{state.fieldErrors.roomTypeId[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="ro-date">Date</Label>
              <Input id="ro-date" name="date" type="date" required />
              {state?.fieldErrors?.date && (
                <p className="text-destructive text-xs">{state.fieldErrors.date[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ro-rate">Rate</Label>
              <Input id="ro-rate" name="rate" type="number" step="0.01" min="0" required />
              {state?.fieldErrors?.rate && (
                <p className="text-destructive text-xs">{state.fieldErrors.rate[0]}</p>
              )}
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ro-reason">Reason</Label>
            <Input id="ro-reason" name="reason" placeholder="Holiday surge, weekend rate..." />
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Save rate'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
