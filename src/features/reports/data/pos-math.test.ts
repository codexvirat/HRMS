import { describe, expect, it } from 'vitest';

import { bucketOrdersByHour, calculateAverageOrderValue } from './pos-math';

describe('calculateAverageOrderValue', () => {
  it('averages order totals', () => {
    expect(calculateAverageOrderValue([{ total: 100 }, { total: 200 }, { total: 300 }])).toBe(200);
  });

  it('returns 0 for no orders', () => {
    expect(calculateAverageOrderValue([])).toBe(0);
  });
});

describe('bucketOrdersByHour', () => {
  it('always returns 24 buckets, zero-filled where there are no orders', () => {
    const buckets = bucketOrdersByHour([]);
    expect(buckets).toHaveLength(24);
    expect(buckets.every((b) => b.count === 0 && b.revenue === 0)).toBe(true);
    expect(buckets.map((b) => b.hour)).toEqual(Array.from({ length: 24 }, (_, i) => i));
  });

  it('groups orders by UTC hour-of-day', () => {
    const buckets = bucketOrdersByHour([
      { at: new Date('2026-08-01T09:15:00Z'), total: 50 },
      { at: new Date('2026-08-02T09:45:00Z'), total: 30 },
      { at: new Date('2026-08-01T13:00:00Z'), total: 20 },
    ]);
    expect(buckets[9]).toEqual({ hour: 9, count: 2, revenue: 80 });
    expect(buckets[13]).toEqual({ hour: 13, count: 1, revenue: 20 });
    expect(buckets[0]).toEqual({ hour: 0, count: 0, revenue: 0 });
  });
});
