import type { Prisma, PrismaClient } from '@/generated/prisma/client';

import { eachNight, toDateOnly, toIsoDate } from './stay-dates';

/** Either the root client or the `tx` of an interactive transaction. */
export type PrismaClientOrTx = PrismaClient | Prisma.TransactionClient;

/** Reservation statuses that hold inventory. */
export const INVENTORY_HOLDING_STATUSES = ['CONFIRMED', 'CHECKED_IN'] as const;

export interface NightAvailability {
  date: Date;
  total: number;
  booked: number;
  available: number;
}

interface StayRange {
  checkInDate: Date;
  checkOutDate: Date;
}

/**
 * Pure per-night inventory math. `total` sellable rooms; every stay that
 * covers a night consumes one unit of it, whether or not a room number has
 * been assigned (OTA bookings arrive per room type, with `roomId = null`).
 * A stay covers [checkIn, checkOut) — the check-out day is free again.
 */
export function computeNightlyAvailability(
  checkIn: Date,
  checkOut: Date,
  total: number,
  stays: StayRange[],
): NightAvailability[] {
  const bookedByNight = new Map<string, number>();
  for (const stay of stays) {
    for (const night of eachNight(stay.checkInDate, stay.checkOutDate)) {
      const key = toIsoDate(night);
      bookedByNight.set(key, (bookedByNight.get(key) ?? 0) + 1);
    }
  }

  return eachNight(checkIn, checkOut).map((date) => {
    const booked = bookedByNight.get(toIsoDate(date)) ?? 0;
    return { date, total, booked, available: Math.max(0, total - booked) };
  });
}

/** Nights in the list that have no free unit left. */
export function soldOutNights(nights: NightAvailability[]): Date[] {
  return nights.filter((n) => n.available < 1).map((n) => n.date);
}

/**
 * Batched availability for several room types over [checkIn, checkOut).
 * Two queries total regardless of how many types are asked for.
 */
export async function getRoomTypesAvailability(
  db: PrismaClientOrTx,
  organizationId: string,
  roomTypeIds: string[],
  checkIn: Date,
  checkOut: Date,
  opts?: { excludeReservationId?: string },
): Promise<Map<string, NightAvailability[]>> {
  const from = toDateOnly(checkIn);
  const to = toDateOnly(checkOut);
  const result = new Map<string, NightAvailability[]>();
  if (roomTypeIds.length === 0) return result;

  const [rooms, reservations] = await Promise.all([
    db.room.findMany({
      // Same rule as getAvailableRooms: OUT_OF_ORDER rooms are not sellable.
      where: { organizationId, roomTypeId: { in: roomTypeIds }, status: { not: 'OUT_OF_ORDER' } },
      select: { roomTypeId: true },
    }),
    db.reservation.findMany({
      where: {
        organizationId,
        roomTypeId: { in: roomTypeIds },
        status: { in: [...INVENTORY_HOLDING_STATUSES] },
        checkInDate: { lt: to },
        checkOutDate: { gt: from },
        ...(opts?.excludeReservationId ? { id: { not: opts.excludeReservationId } } : {}),
      },
      select: { roomTypeId: true, checkInDate: true, checkOutDate: true },
    }),
  ]);

  for (const roomTypeId of roomTypeIds) {
    const total = rooms.filter((r) => r.roomTypeId === roomTypeId).length;
    const stays = reservations.filter((r) => r.roomTypeId === roomTypeId);
    result.set(roomTypeId, computeNightlyAvailability(from, to, total, stays));
  }
  return result;
}

/** Number of sellable rooms of a type for each night in [checkIn, checkOut). */
export async function getRoomTypeAvailability(
  db: PrismaClientOrTx,
  organizationId: string,
  roomTypeId: string,
  checkIn: Date,
  checkOut: Date,
  opts?: { excludeReservationId?: string },
): Promise<NightAvailability[]> {
  const map = await getRoomTypesAvailability(
    db,
    organizationId,
    [roomTypeId],
    checkIn,
    checkOut,
    opts,
  );
  return map.get(roomTypeId) ?? [];
}
