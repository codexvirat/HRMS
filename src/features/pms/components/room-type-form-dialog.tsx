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
import { Textarea } from '@/components/ui/textarea';

import { createRoomType } from '../actions/room-type.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function RoomTypeFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createRoomType, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add room type</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add room type</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="rt-name">Name</Label>
            <Input id="rt-name" name="name" placeholder="Deluxe King" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="rt-rate">Base rate / night</Label>
              <Input id="rt-rate" name="baseRate" type="number" step="0.01" min="0" required />
              {state?.fieldErrors?.baseRate && (
                <p className="text-destructive text-xs">{state.fieldErrors.baseRate[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rt-capacity">Capacity (guests)</Label>
              <Input id="rt-capacity" name="capacity" type="number" min="1" required />
              {state?.fieldErrors?.capacity && (
                <p className="text-destructive text-xs">{state.fieldErrors.capacity[0]}</p>
              )}
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rt-amenities">Amenities (comma-separated)</Label>
            <Input id="rt-amenities" name="amenities" placeholder="Wi-Fi, AC, Sea view" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rt-description">Description</Label>
            <Textarea id="rt-description" name="description" rows={3} />
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add room type'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
