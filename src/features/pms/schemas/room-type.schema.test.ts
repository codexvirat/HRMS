import { describe, expect, it } from 'vitest';

import { roomTypeSchema } from './room-type.schema';

describe('roomTypeSchema', () => {
  it('accepts a valid room type', () => {
    const result = roomTypeSchema.safeParse({
      name: 'Deluxe King',
      baseRate: '150',
      capacity: '2',
      amenities: 'Wi-Fi, AC',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a non-positive base rate', () => {
    const result = roomTypeSchema.safeParse({ name: 'Deluxe King', baseRate: '0', capacity: '2' });
    expect(result.success).toBe(false);
  });

  it('rejects zero capacity', () => {
    const result = roomTypeSchema.safeParse({
      name: 'Deluxe King',
      baseRate: '150',
      capacity: '0',
    });
    expect(result.success).toBe(false);
  });
});
