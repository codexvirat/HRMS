import { describe, expect, it, vi } from 'vitest';

import {
  computeNightlyAvailability,
  getRoomTypeAvailability,
  soldOutNights,
  type PrismaClientOrTx,
} from './availability';

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const stay = (checkIn: string, checkOut: string) => ({
  checkInDate: d(checkIn),
  checkOutDate: d(checkOut),
});

describe('computeNightlyAvailability', () => {
  it('returns one entry per night, excluding the check-out day', () => {
    const nights = computeNightlyAvailability(d('2026-12-20'), d('2026-12-23'), 2, []);
    expect(nights.map((n) => n.date.toISOString().slice(0, 10))).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
    ]);
    expect(nights.every((n) => n.total === 2 && n.booked === 0 && n.available === 2)).toBe(true);
  });

  it('counts only the nights an overlapping stay actually covers', () => {
    const nights = computeNightlyAvailability(d('2026-12-20'), d('2026-12-24'), 2, [
      stay('2026-12-18', '2026-12-21'), // covers 20th
      stay('2026-12-22', '2026-12-26'), // covers 22nd, 23rd
      stay('2026-12-21', '2026-12-23'), // covers 21st, 22nd
    ]);
    expect(nights.map((n) => n.booked)).toEqual([1, 1, 2, 1]);
    expect(nights.map((n) => n.available)).toEqual([1, 1, 0, 1]);
  });

  it('treats the check-out day as free for the next guest', () => {
    const nights = computeNightlyAvailability(d('2026-12-22'), d('2026-12-23'), 1, [
      stay('2026-12-20', '2026-12-22'),
    ]);
    expect(nights[0]).toMatchObject({ booked: 0, available: 1 });
  });

  it('never reports negative availability when overbooked', () => {
    const nights = computeNightlyAvailability(d('2026-12-20'), d('2026-12-21'), 1, [
      stay('2026-12-20', '2026-12-21'),
      stay('2026-12-20', '2026-12-21'),
    ]);
    expect(nights[0]).toMatchObject({ booked: 2, available: 0 });
    expect(soldOutNights(nights)).toHaveLength(1);
  });

  it('returns no nights for an empty or inverted range', () => {
    expect(computeNightlyAvailability(d('2026-12-20'), d('2026-12-20'), 1, [])).toEqual([]);
    expect(computeNightlyAvailability(d('2026-12-21'), d('2026-12-20'), 1, [])).toEqual([]);
  });
});

/**
 * A fake db that applies the same filters Postgres would, so the tests pin
 * down the query contract (which statuses count, roomId not required,
 * OUT_OF_ORDER excluded) rather than just the arithmetic.
 */
function fakeDb(
  rooms: { roomTypeId: string; status: string }[],
  reservations: {
    id: string;
    roomTypeId: string;
    roomId: string | null;
    status: string;
    checkInDate: Date;
    checkOutDate: Date;
  }[],
) {
  const roomFindMany = vi.fn(async ({ where }) =>
    rooms.filter(
      (r) => where.roomTypeId.in.includes(r.roomTypeId) && r.status !== where.status.not,
    ),
  );
  const reservationFindMany = vi.fn(async ({ where }) =>
    reservations.filter(
      (r) =>
        where.roomTypeId.in.includes(r.roomTypeId) &&
        where.status.in.includes(r.status) &&
        r.checkInDate < where.checkInDate.lt &&
        r.checkOutDate > where.checkOutDate.gt &&
        (!where.id || r.id !== where.id.not),
    ),
  );
  return {
    db: {
      room: { findMany: roomFindMany },
      reservation: { findMany: reservationFindMany },
    } as unknown as PrismaClientOrTx,
    roomFindMany,
    reservationFindMany,
  };
}

const res = (
  id: string,
  status: string,
  roomId: string | null,
  checkIn: string,
  checkOut: string,
  roomTypeId = 'deluxe',
) => ({ id, status, roomId, roomTypeId, ...stay(checkIn, checkOut) });

describe('getRoomTypeAvailability', () => {
  const rooms = [
    { roomTypeId: 'deluxe', status: 'AVAILABLE' },
    { roomTypeId: 'deluxe', status: 'OCCUPIED' },
    { roomTypeId: 'deluxe', status: 'OUT_OF_ORDER' },
    { roomTypeId: 'suite', status: 'AVAILABLE' },
  ];

  it('excludes OUT_OF_ORDER rooms from the total', async () => {
    const { db } = fakeDb(rooms, []);
    const nights = await getRoomTypeAvailability(
      db,
      'org',
      'deluxe',
      d('2026-12-20'),
      d('2026-12-21'),
    );
    expect(nights).toEqual([{ date: d('2026-12-20'), total: 2, booked: 0, available: 2 }]);
  });

  it('counts unassigned (roomId = null) reservations as booked', async () => {
    const { db } = fakeDb(rooms, [res('ota-1', 'CONFIRMED', null, '2026-12-20', '2026-12-22')]);
    const nights = await getRoomTypeAvailability(
      db,
      'org',
      'deluxe',
      d('2026-12-20'),
      d('2026-12-22'),
    );
    expect(nights.map((n) => n.available)).toEqual([1, 1]);
  });

  it('counts CONFIRMED and CHECKED_IN but not CANCELLED / CHECKED_OUT / NO_SHOW', async () => {
    const { db } = fakeDb(rooms, [
      res('a', 'CONFIRMED', 'r1', '2026-12-20', '2026-12-21'),
      res('b', 'CHECKED_IN', 'r2', '2026-12-20', '2026-12-21'),
      res('c', 'CANCELLED', null, '2026-12-20', '2026-12-21'),
      res('d', 'CHECKED_OUT', 'r1', '2026-12-20', '2026-12-21'),
      res('e', 'NO_SHOW', null, '2026-12-20', '2026-12-21'),
    ]);
    const [night] = await getRoomTypeAvailability(
      db,
      'org',
      'deluxe',
      d('2026-12-20'),
      d('2026-12-21'),
    );
    expect(night).toMatchObject({ total: 2, booked: 2, available: 0 });
  });

  it('ignores other room types and non-overlapping stays', async () => {
    const { db } = fakeDb(rooms, [
      res('a', 'CONFIRMED', null, '2026-12-20', '2026-12-21', 'suite'),
      res('b', 'CONFIRMED', null, '2026-12-18', '2026-12-20'), // checks out on the 20th
      res('c', 'CONFIRMED', null, '2026-12-21', '2026-12-23'), // checks in on the 21st
    ]);
    const nights = await getRoomTypeAvailability(
      db,
      'org',
      'deluxe',
      d('2026-12-20'),
      d('2026-12-21'),
    );
    expect(nights).toEqual([{ date: d('2026-12-20'), total: 2, booked: 0, available: 2 }]);
  });

  it('can exclude a reservation (for modifications)', async () => {
    const { db } = fakeDb(rooms, [
      res('self', 'CONFIRMED', null, '2026-12-20', '2026-12-21'),
      res('other', 'CONFIRMED', null, '2026-12-20', '2026-12-21'),
    ]);
    const [night] = await getRoomTypeAvailability(
      db,
      'org',
      'deluxe',
      d('2026-12-20'),
      d('2026-12-21'),
      { excludeReservationId: 'self' },
    );
    expect(night.booked).toBe(1);
  });

  it('scopes both queries by organizationId', async () => {
    const { db, roomFindMany, reservationFindMany } = fakeDb(rooms, []);
    await getRoomTypeAvailability(db, 'org-42', 'deluxe', d('2026-12-20'), d('2026-12-21'));
    expect(roomFindMany.mock.calls[0][0].where.organizationId).toBe('org-42');
    expect(reservationFindMany.mock.calls[0][0].where.organizationId).toBe('org-42');
  });
});
