// Pure date-bucketing math, deliberately free of any Prisma/env import so
// it can be unit tested without pulling in the database/env validation
// chain (same rationale as hotel-math.ts and pos-math.ts).

export interface PeriodCount {
  period: string;
  count: number;
}

function isoWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7; // Sunday -> 7, so Monday=1..Sunday=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum); // move to this week's Thursday
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Buckets a list of dates into ISO week ("2026-W05") or calendar month
 * ("2026-08") periods, sorted ascending.
 */
export function bucketDatesByPeriod(dates: Date[], granularity: 'week' | 'month'): PeriodCount[] {
  const counts = new Map<string, number>();
  for (const date of dates) {
    const key = granularity === 'month' ? monthKey(date) : isoWeekKey(date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([period, count]) => ({ period, count }))
    .sort((a, b) => a.period.localeCompare(b.period));
}
