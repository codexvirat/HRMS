'use client';

import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { VoiceInputButton } from '@/components/shared/voice-input-button';
import { Button } from '@/components/ui/button';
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

import { createReservation } from '../actions/reservation.action';
import { parseReservationVoiceInput } from '../lib/voice-reservation-parser';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface RoomOption {
  id: string;
  number: string;
  floor: string | null;
  status: string;
  roomTypeId: string;
}

export function NewReservationForm({
  guests,
  roomTypes,
  rooms,
}: {
  guests: { id: string; name: string; email: string | null }[];
  roomTypes: { id: string; name: string; baseRate: number; capacity: number }[];
  rooms: RoomOption[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createReservation, initialState);
  const [roomTypeId, setRoomTypeId] = useState('');
  const [voiceTranscript, setVoiceTranscript] = useState('');

  const checkInRef = useRef<HTMLInputElement>(null);
  const checkOutRef = useRef<HTMLInputElement>(null);
  const adultsRef = useRef<HTMLInputElement>(null);
  const childrenRef = useRef<HTMLInputElement>(null);

  const availableRoomOptions = useMemo(
    () => rooms.filter((r) => r.roomTypeId === roomTypeId && r.status !== 'OUT_OF_ORDER'),
    [rooms, roomTypeId],
  );

  useEffect(() => {
    if (state?.success) {
      router.push('/pms/reservations');
    }
  }, [state, router]);

  // "Voice Booking" — transcribes speech via the browser's native Web Speech
  // API (VoiceInputButton) and does a best-effort parse of dates/guest
  // counts out of it. Deliberately imperative (refs, not controlled state)
  // so the rest of this uncontrolled form doesn't need restructuring — a
  // field the parser can't confidently fill is simply left for the guest to
  // enter manually.
  function handleVoiceTranscript(text: string) {
    setVoiceTranscript(text);
    const parsed = parseReservationVoiceInput(text);
    if (parsed.checkInDate && checkInRef.current) checkInRef.current.value = parsed.checkInDate;
    if (parsed.checkOutDate && checkOutRef.current) checkOutRef.current.value = parsed.checkOutDate;
    if (parsed.adults !== undefined && adultsRef.current) {
      adultsRef.current.value = String(parsed.adults);
    }
    if (parsed.children !== undefined && childrenRef.current) {
      childrenRef.current.value = String(parsed.children);
    }
  }

  return (
    <form action={formAction} className="grid max-w-xl gap-4">
      <div className="bg-muted/50 grid gap-2 rounded-md border p-3">
        <div className="flex items-center gap-2">
          <VoiceInputButton label="Voice booking" onTranscript={handleVoiceTranscript} />
          <p className="text-sm font-medium">Voice booking</p>
        </div>
        <p className="text-muted-foreground text-xs">
          Say something like &quot;2 adults and 1 child from August 10th to August 15th&quot; to
          fill in the dates and guest counts below. Best support is in Chrome-based browsers; voice
          input isn&apos;t supported in every browser, so the fields below always work manually too.
        </p>
        {voiceTranscript && (
          <p className="text-muted-foreground text-xs italic">
            Heard: &quot;{voiceTranscript}&quot;
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="res-guest">Guest</Label>
        <Select name="guestId" required>
          <SelectTrigger id="res-guest" className="w-full">
            <SelectValue placeholder="Select a guest" />
          </SelectTrigger>
          <SelectContent>
            {guests.map((guest) => (
              <SelectItem key={guest.id} value={guest.id}>
                {guest.name} {guest.email ? `(${guest.email})` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {state?.fieldErrors?.guestId && (
          <p className="text-destructive text-xs">{state.fieldErrors.guestId[0]}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="res-checkin">Check-in</Label>
          <Input id="res-checkin" name="checkInDate" type="date" required ref={checkInRef} />
          {state?.fieldErrors?.checkInDate && (
            <p className="text-destructive text-xs">{state.fieldErrors.checkInDate[0]}</p>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="res-checkout">Check-out</Label>
          <Input id="res-checkout" name="checkOutDate" type="date" required ref={checkOutRef} />
          {state?.fieldErrors?.checkOutDate && (
            <p className="text-destructive text-xs">{state.fieldErrors.checkOutDate[0]}</p>
          )}
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="res-room-type">Room type</Label>
        <Select
          name="roomTypeId"
          required
          value={roomTypeId}
          onValueChange={(value) => setRoomTypeId(value ?? '')}
        >
          <SelectTrigger id="res-room-type" className="w-full">
            <SelectValue placeholder="Select a room type" />
          </SelectTrigger>
          <SelectContent>
            {roomTypes.map((rt) => (
              <SelectItem key={rt.id} value={rt.id}>
                {rt.name} — ${Number(rt.baseRate).toFixed(2)}/night (up to {rt.capacity} guests)
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {state?.fieldErrors?.roomTypeId && (
          <p className="text-destructive text-xs">{state.fieldErrors.roomTypeId[0]}</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="res-room">Room</Label>
        <Select name="roomId" required disabled={!roomTypeId}>
          <SelectTrigger id="res-room" className="w-full">
            <SelectValue placeholder={roomTypeId ? 'Select a room' : 'Select a room type first'} />
          </SelectTrigger>
          <SelectContent>
            {availableRoomOptions.map((room) => (
              <SelectItem key={room.id} value={room.id}>
                Room {room.number} {room.floor ? `(Floor ${room.floor})` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {roomTypeId && availableRoomOptions.length === 0 && (
          <p className="text-muted-foreground text-xs">No rooms of this type exist yet.</p>
        )}
        {state?.fieldErrors?.roomId && (
          <p className="text-destructive text-xs">{state.fieldErrors.roomId[0]}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="res-adults">Adults</Label>
          <Input
            id="res-adults"
            name="adults"
            type="number"
            min="1"
            defaultValue={1}
            ref={adultsRef}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="res-children">Children</Label>
          <Input
            id="res-children"
            name="children"
            type="number"
            min="0"
            defaultValue={0}
            ref={childrenRef}
          />
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="res-notes">Notes</Label>
        <Textarea id="res-notes" name="notes" rows={3} />
      </div>

      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? 'Booking...' : 'Create reservation'}
      </Button>
    </form>
  );
}
