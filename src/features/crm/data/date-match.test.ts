import { describe, expect, it } from 'vitest';

import { daysUntilNextOccurrence, isSameCalendarMonth, isWithinUpcomingWindow } from './date-match';

describe('isSameCalendarMonth', () => {
  it('matches same month regardless of year or day', () => {
    expect(isSameCalendarMonth(new Date('1990-03-15'), new Date('2026-03-01'))).toBe(true);
  });

  it('rejects a different month', () => {
    expect(isSameCalendarMonth(new Date('1990-04-15'), new Date('2026-03-01'))).toBe(false);
  });
});

describe('daysUntilNextOccurrence', () => {
  it('returns 0 when the occurrence is today', () => {
    expect(daysUntilNextOccurrence(new Date('1990-08-05'), new Date('2026-08-05'))).toBe(0);
  });

  it('counts forward within the same year', () => {
    expect(daysUntilNextOccurrence(new Date('1990-08-10'), new Date('2026-08-05'))).toBe(5);
  });

  it('rolls over to next year once this year has passed', () => {
    expect(daysUntilNextOccurrence(new Date('1990-01-01'), new Date('2026-12-30'))).toBe(2);
  });

  it('clamps a Feb 29 birthday to Feb 28 in a non-leap year', () => {
    // 2026 is not a leap year.
    expect(daysUntilNextOccurrence(new Date('1992-02-29'), new Date('2026-02-28'))).toBe(0);
  });
});

describe('isWithinUpcomingWindow', () => {
  it('is true for a date within the window', () => {
    expect(isWithinUpcomingWindow(new Date('1990-08-10'), new Date('2026-08-05'), 7)).toBe(true);
  });

  it('is false for a date outside the window', () => {
    expect(isWithinUpcomingWindow(new Date('1990-09-10'), new Date('2026-08-05'), 7)).toBe(false);
  });

  it('is true for a date exactly on the boundary', () => {
    expect(isWithinUpcomingWindow(new Date('1990-08-12'), new Date('2026-08-05'), 7)).toBe(true);
  });

  it('is true for today', () => {
    expect(isWithinUpcomingWindow(new Date('1990-08-05'), new Date('2026-08-05'), 7)).toBe(true);
  });
});
