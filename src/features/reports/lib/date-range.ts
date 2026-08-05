// Shared date-range plumbing for every report page. Every report in this
// feature treats the range as [from, to) — `to` exclusive — so a stay/order/
// ledger entry that falls exactly on the selected end date is still
// included, and per-day bucketing (nights, revenue-by-day, …) doesn't have
// to special-case an inclusive boundary. This is a deliberate departure from
// finance's own report pages (pnl/gst), which compare with `lte` against a
// raw, inclusive `to` — that convention is left untouched on those pages;
// this module only governs the new reports built in this phase.

export interface DateRange {
  from: Date;
  to: Date;
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Midnight of the day after `date` — turns a user-picked, inclusive end date into the exclusive upper bound this feature's queries expect. */
export function toExclusiveEnd(date: Date): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  return next;
}

export interface ResolvedDateRange {
  /** Raw, inclusive end date as picked by the user — for redisplaying in the filter form. */
  toInput: Date;
  range: DateRange;
}

/** Defaults to "since the start of this month, through today" when no range is given, matching the sensible default finance's report pages already use. */
export function resolveDateRange(from?: string, to?: string): ResolvedDateRange {
  const fromDate = from ? new Date(from) : startOfMonth(new Date());
  const toInput = to ? new Date(to) : new Date();
  return { toInput, range: { from: fromDate, to: toExclusiveEnd(toInput) } };
}
