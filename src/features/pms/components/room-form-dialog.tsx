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

import { createRoom } from '../actions/room.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function RoomFormDialog({
  roomTypes,
  properties,
}: {
  roomTypes: { id: string; name: string }[];
  properties: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createRoom, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button disabled={roomTypes.length === 0}>Add room</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add room</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="room-type">Room type</Label>
            <Select name="roomTypeId" required>
              <SelectTrigger id="room-type" className="w-full">
                <SelectValue placeholder="Select a room type" />
              </SelectTrigger>
              <SelectContent>
                {roomTypes.map((rt) => (
                  <SelectItem key={rt.id} value={rt.id}>
                    {rt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.fieldErrors?.roomTypeId && (
              <p className="text-destructive text-xs">{state.fieldErrors.roomTypeId[0]}</p>
            )}
          </div>
          {properties.length > 0 && (
            <div className="grid gap-1.5">
              <Label htmlFor="room-property">Property (optional)</Label>
              <Select name="propertyId">
                <SelectTrigger id="room-property" className="w-full">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="room-number">Room number</Label>
              <Input id="room-number" name="number" placeholder="101" required />
              {state?.fieldErrors?.number && (
                <p className="text-destructive text-xs">{state.fieldErrors.number[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="room-floor">Floor</Label>
              <Input id="room-floor" name="floor" placeholder="1" />
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add room'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
