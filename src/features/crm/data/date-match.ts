// Pure month/day date-matching math (birthdays, anniversaries), deliberately
// free of any Prisma/env import so it can be unit-tested without pulling in
// the database/env chain (same rationale as finance/data/journal-math.ts).
//
// All comparisons use UTC getters. Customer.dateOfBirth/anniversaryDate are
// stored as `@db.Date` columns, which Prisma returns as JS Dates at UTC
// midnight — using local-time getters here would shift the day near
// midnight depending on the server's timezone.

function daysInUtcMonth(year: number, month: number): number {
  // month is 1-indexed; day 0 of the *next* month is the last day of this one.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * True when `date` falls in the same calendar month as `reference`,
 * ignoring year — powers the BIRTHDAY_THIS_MONTH / ANNIVERSARY_THIS_MONTH
 * campaign audiences.
 */
export function isSameCalendarMonth(date: Date, reference: Date): boolean {
  return date.getUTCMonth() === reference.getUTCMonth();
}

/**
 * Number of days from `from` (inclusive, 0 = today) until the next
 * occurrence of `date`'s month/day. Always resolves to a date on or after
 * `from` — if this year's occurrence has already passed, rolls to next
 * year's. Feb 29 birthdays clamp to Feb 28 in a non-leap target year, so
 * they still count as "this month" every year rather than only every four.
 */
export function daysUntilNextOccurrence(date: Date, from: Date): number {
  const fromUtc = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const month = date.getUTCMonth();
  const day = Math.min(date.getUTCDate(), daysInUtcMonth(from.getUTCFullYear(), month + 1));

  let occurrence = Date.UTC(from.getUTCFullYear(), month, day);
  if (occurrence < fromUtc) {
    const nextYear = from.getUTCFullYear() + 1;
    const clampedDay = Math.min(date.getUTCDate(), daysInUtcMonth(nextYear, month + 1));
    occurrence = Date.UTC(nextYear, month, clampedDay);
  }

  return Math.round((occurrence - fromUtc) / 86_400_000);
}

/**
 * True when `date`'s next month/day occurrence falls within the next
 * `daysAhead` days (inclusive of today) — powers
 * getUpcomingBirthdays/getUpcomingAnniversaries.
 */
export function isWithinUpcomingWindow(date: Date, from: Date, daysAhead: number): boolean {
  const days = daysUntilNextOccurrence(date, from);
  return days >= 0 && days <= daysAhead;
}
