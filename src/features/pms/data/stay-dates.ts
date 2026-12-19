/**
 * Pure date helpers for stays. Stay dates are date-only UTC (`@db.Date`), so
 * every comparison normalizes to UTC midnight first. Kept free of any prisma
 * import so pure modules (availability math, channel-manager mappers) and
 * their unit tests can use them without a database.
 */
export function toDateOnly(date: Date | string): Date {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Every night in [checkInDate, checkOutDate) — the check-out day itself is not a night. */
export function eachNight(checkInDate: Date, checkOutDate: Date): Date[] {
  const nights: Date[] = [];
  const cursor = toDateOnly(checkInDate);
  const end = toDateOnly(checkOutDate);
  while (cursor < end) {
    nights.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return nights;
}

/** `YYYY-MM-DD` for a date-only value. */
export function toIsoDate(date: Date): string {
  return toDateOnly(date).toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  const d = toDateOnly(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}
