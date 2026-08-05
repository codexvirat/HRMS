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

import { createMaintenanceTicket } from '../actions/maintenance.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function MaintenanceTicketFormDialog({
  rooms,
}: {
  rooms: { id: string; number: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createMaintenanceTicket, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button disabled={rooms.length === 0}>New ticket</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New maintenance ticket</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="mt-room">Room</Label>
            <Select name="roomId" required>
              <SelectTrigger id="mt-room" className="w-full">
                <SelectValue placeholder="Select a room" />
              </SelectTrigger>
              <SelectContent>
                {rooms.map((room) => (
                  <SelectItem key={room.id} value={room.id}>
                    Room {room.number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.fieldErrors?.roomId && (
              <p className="text-destructive text-xs">{state.fieldErrors.roomId[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mt-title">Title</Label>
            <Input id="mt-title" name="title" placeholder="AC not working" required />
            {state?.fieldErrors?.title && (
              <p className="text-destructive text-xs">{state.fieldErrors.title[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mt-priority">Priority</Label>
            <Select name="priority" defaultValue="MEDIUM">
              <SelectTrigger id="mt-priority" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LOW">Low</SelectItem>
                <SelectItem value="MEDIUM">Medium</SelectItem>
                <SelectItem value="HIGH">High</SelectItem>
                <SelectItem value="URGENT">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mt-description">Description</Label>
            <Textarea id="mt-description" name="description" rows={3} />
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Create ticket'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
