import { describe, expect, it } from 'vitest';

import { bucketDatesByPeriod } from './customer-math';

describe('bucketDatesByPeriod', () => {
  it('buckets dates into calendar months, sorted ascending', () => {
    const result = bucketDatesByPeriod(
      [
        new Date('2026-01-15T00:00:00Z'),
        new Date('2026-01-20T00:00:00Z'),
        new Date('2026-02-01T00:00:00Z'),
      ],
      'month',
    );
    expect(result).toEqual([
      { period: '2026-01', count: 2 },
      { period: '2026-02', count: 1 },
    ]);
  });

  it('buckets dates into ISO weeks, sorted ascending', () => {
    // 2026-01-01 is a Thursday (ISO week 1). 2026-01-05 and 2026-01-07 are
    // Monday/Wednesday of the following ISO week (week 2).
    const result = bucketDatesByPeriod(
      [
        new Date('2026-01-01T00:00:00Z'),
        new Date('2026-01-05T00:00:00Z'),
        new Date('2026-01-07T00:00:00Z'),
      ],
      'week',
    );
    expect(result).toEqual([
      { period: '2026-W01', count: 1 },
      { period: '2026-W02', count: 2 },
    ]);
  });

  it('returns an empty array for no dates', () => {
    expect(bucketDatesByPeriod([], 'month')).toEqual([]);
  });
});
