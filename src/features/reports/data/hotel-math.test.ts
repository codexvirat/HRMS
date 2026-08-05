import { describe, expect, it } from 'vitest';

import {
  calculateADR,
  calculateOccupancyRate,
  calculateRevPAR,
  nightsBetween,
  nightsOverlap,
} from './hotel-math';

describe('calculateOccupancyRate', () => {
  it('computes occupied-nights as a percentage of available room-nights (10 rooms, 1 day, 7 occupied)', () => {
    expect(calculateOccupancyRate(7, 10)).toBe(70);
  });

  it('returns 0 when there are no available room-nights', () => {
    expect(calculateOccupancyRate(0, 0)).toBe(0);
  });
});

describe('calculateADR', () => {
  it('divides room revenue by occupied room-nights', () => {
    // 10 rooms, 7 occupied room-nights, $700 revenue -> $100 ADR
    expect(calculateADR(700, 7)).toBe(100);
  });

  it('returns 0 when nothing was occupied', () => {
    expect(calculateADR(700, 0)).toBe(0);
  });
});

describe('calculateRevPAR', () => {
  it('divides room revenue by available room-nights', () => {
    // 10 rooms, 1 day of available room-nights, $700 revenue -> $70 RevPAR
    expect(calculateRevPAR(700, 10)).toBe(70);
  });

  it('equals ADR x occupancy rate for the same fixture', () => {
    const adr = calculateADR(700, 7);
    const occupancy = calculateOccupancyRate(7, 10) / 100;
    expect(calculateRevPAR(700, 10)).toBeCloseTo(adr * occupancy, 10);
  });

  it('returns 0 when there are no available room-nights', () => {
    expect(calculateRevPAR(700, 0)).toBe(0);
  });
});

describe('nightsBetween', () => {
  it('counts whole nights between two date-only boundaries', () => {
    expect(nightsBetween(new Date('2026-08-01'), new Date('2026-08-04'))).toBe(3);
  });

  it('returns 0 for a same-day range', () => {
    expect(nightsBetween(new Date('2026-08-01'), new Date('2026-08-01'))).toBe(0);
  });
});

describe('nightsOverlap', () => {
  it('clips a stay to the requested range when it starts before the range', () => {
    // Stay: Jul 30 -> Aug 5 (6 nights). Range: Aug 1 -> Aug 5 (exclusive) -> 4 nights inside range.
    const nights = nightsOverlap(
      new Date('2026-07-30'),
      new Date('2026-08-05'),
      new Date('2026-08-01'),
      new Date('2026-08-05'),
    );
    expect(nights).toBe(4);
  });

  it('returns 0 when the stay does not overlap the range at all', () => {
    const nights = nightsOverlap(
      new Date('2026-06-01'),
      new Date('2026-06-03'),
      new Date('2026-08-01'),
      new Date('2026-08-05'),
    );
    expect(nights).toBe(0);
  });

  it('returns the full stay length when the stay is entirely inside the range', () => {
    const nights = nightsOverlap(
      new Date('2026-08-02'),
      new Date('2026-08-04'),
      new Date('2026-08-01'),
      new Date('2026-08-10'),
    );
    expect(nights).toBe(2);
  });
});
