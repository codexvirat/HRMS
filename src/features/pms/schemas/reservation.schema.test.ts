import { describe, expect, it } from 'vitest';

import { reservationSchema } from './reservation.schema';

const validInput = {
  guestId: 'guest_1',
  roomTypeId: 'rt_1',
  roomId: 'room_1',
  checkInDate: '2026-06-01',
  checkOutDate: '2026-06-03',
  adults: '2',
  children: '0',
};

describe('reservationSchema', () => {
  it('accepts a valid reservation', () => {
    expect(reservationSchema.safeParse(validInput).success).toBe(true);
  });

  it('rejects check-out on or before check-in', () => {
    const result = reservationSchema.safeParse({
      ...validInput,
      checkInDate: '2026-06-03',
      checkOutDate: '2026-06-03',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a missing room', () => {
    const result = reservationSchema.safeParse({ ...validInput, roomId: '' });
    expect(result.success).toBe(false);
  });
});
