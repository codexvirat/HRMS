import { describe, expect, it } from 'vitest';

import { zonedDayRange, zonedToday } from './zoned-day';

describe('zonedDayRange', () => {
  it('maps an IST calendar day to its UTC instants', () => {
    const { start, end } = zonedDayRange('2026-12-21', 'Asia/Kolkata');
    expect(start.toISOString()).toBe('2026-12-20T18:30:00.000Z');
    expect(end.toISOString()).toBe('2026-12-21T18:30:00.000Z');
  });

  it('handles month ends and DST days', () => {
    expect(zonedDayRange('2026-12-31', 'Asia/Kolkata').end.toISOString()).toBe(
      '2026-12-31T18:30:00.000Z',
    );
    // US DST starts 2026-03-08: that local day is 23 hours long.
    const { start, end } = zonedDayRange('2026-03-08', 'America/New_York');
    expect(start.toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(end.toISOString()).toBe('2026-03-09T04:00:00.000Z');
  });

  it('gives today in the zone', () => {
    expect(zonedToday('Asia/Kolkata', new Date('2026-12-21T20:00:00Z'))).toBe('2026-12-22');
  });
});
