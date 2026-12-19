import type { Prisma } from '@/generated/prisma/client';

import { getRoomTypeAvailability, soldOutNights } from './availability';
import { withRoomTypeLock } from './booking-lock';
import { getAvailableRooms } from './reservations';

export interface BookReservationInput {
  organizationId: string;
  guestId: string;
  roomTypeId: string;
  /**
   * A specific room the caller chose (must be free for every night), or
   * 'auto' to take the first free room of the type — falling back to an
   * unassigned (`roomId = null`) reservation when the type has a free unit
   * every night but no single room number is free for the whole stay.
   */
  roomId: string | 'auto';
  checkInDate: Date;
  checkOutDate: Date;
  adults: number;
  children: number;
  rateSnapshot: number;
  notes?: string | null;
  extra?: Omit<
    Prisma.ReservationUncheckedCreateInput,
    | 'organizationId'
    | 'guestId'
    | 'roomTypeId'
    | 'roomId'
    | 'checkInDate'
    | 'checkOutDate'
    | 'adults'
    | 'children'
    | 'rateSnapshot'
    | 'notes'
  >;
}

export type BookReservationResult =
  | { ok: true; reservationId: string; roomId: string | null }
  | { ok: false; reason: 'SOLD_OUT'; soldOutDates: Date[] }
  | { ok: false; reason: 'ROOM_TAKEN' };

/**
 * The one code path for staff and public bookings: checks per-type
 * availability for every night (unassigned reservations included) and, when
 * a room is chosen, that the room itself is free — then inserts, all inside
 * the room type's advisory lock so two concurrent callers can't both take
 * the last unit.
 */
export async function bookReservation(input: BookReservationInput): Promise<BookReservationResult> {
  const { organizationId, roomTypeId, checkInDate, checkOutDate } = input;

  return withRoomTypeLock(organizationId, roomTypeId, async (tx) => {
    const nights = await getRoomTypeAvailability(
      tx,
      organizationId,
      roomTypeId,
      checkInDate,
      checkOutDate,
    );
    const soldOut = nights.length === 0 ? [checkInDate] : soldOutNights(nights);
    if (soldOut.length > 0) {
      return { ok: false, reason: 'SOLD_OUT', soldOutDates: soldOut } as const;
    }

    const freeRooms = await getAvailableRooms(
      organizationId,
      roomTypeId,
      checkInDate,
      checkOutDate,
      undefined,
      tx,
    );

    let roomId: string | null;
    if (input.roomId === 'auto') {
      roomId = freeRooms[0]?.id ?? null;
    } else {
      if (!freeRooms.some((room) => room.id === input.roomId)) {
        return { ok: false, reason: 'ROOM_TAKEN' } as const;
      }
      roomId = input.roomId;
    }

    const reservation = await tx.reservation.create({
      data: {
        ...input.extra,
        organizationId,
        guestId: input.guestId,
        roomTypeId,
        roomId,
        checkInDate,
        checkOutDate,
        adults: input.adults,
        children: input.children,
        notes: input.notes ?? null,
        rateSnapshot: input.rateSnapshot,
      },
      select: { id: true },
    });

    return { ok: true, reservationId: reservation.id, roomId } as const;
  });
}
