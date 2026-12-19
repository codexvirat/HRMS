'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { assignRoom } from '../actions/reservation.action';

export function AssignRoomForm({
  reservationId,
  currentRoomId,
  rooms,
}: {
  reservationId: string;
  currentRoomId: string | null;
  rooms: { id: string; number: string }[];
}) {
  const [roomId, setRoomId] = useState<string>('');
  const [pending, startTransition] = useTransition();
  const options = rooms.filter((r) => r.id !== currentRoomId);

  if (options.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        {currentRoomId
          ? 'No other room of this type is free for the whole stay.'
          : 'No room of this type is free for the whole stay — free one up or move the guest.'}
      </p>
    );
  }

  function handleAssign() {
    if (!roomId) return;
    startTransition(async () => {
      const result = await assignRoom(reservationId, roomId);
      if (result.success) {
        toast.success('Room assigned.');
        setRoomId('');
      } else {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Select value={roomId} onValueChange={(v) => setRoomId(String(v ?? ''))}>
        <SelectTrigger className="w-48">
          <SelectValue placeholder={currentRoomId ? 'Move to room…' : 'Pick a room…'} />
        </SelectTrigger>
        <SelectContent>
          {options.map((room) => (
            <SelectItem key={room.id} value={room.id}>
              Room {room.number}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button onClick={handleAssign} disabled={!roomId || pending}>
        {pending ? 'Saving...' : currentRoomId ? 'Change room' : 'Assign room'}
      </Button>
    </div>
  );
}
