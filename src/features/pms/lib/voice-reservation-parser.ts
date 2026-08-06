// Pure text-parsing heuristics for the PMS "Voice booking" affordance —
// takes whatever the browser's SpeechRecognition transcribed (see
// src/components/shared/voice-input-button.tsx) and extracts adults/
// children counts and check-in/check-out dates where feasible. Deliberately
// simple: this is a best-effort convenience, not a full NLU pipeline — a
// user can always fall back to the ordinary date/number inputs, so a missed
// or partial parse degrades gracefully rather than needing to be perfect.

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export interface ParsedReservationVoiceInput {
  adults?: number;
  children?: number;
  /** ISO yyyy-mm-dd, ready to assign directly to a `type="date"` input's value. */
  checkInDate?: string;
  checkOutDate?: string;
}

function wordToNumber(token: string): number | null {
  const lower = token.toLowerCase();
  if (lower in NUMBER_WORDS) return NUMBER_WORDS[lower];
  const n = Number(lower);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function monthIndexFromToken(token: string): number {
  const lower = token.toLowerCase();
  return MONTHS.findIndex((month) => month === lower || month.startsWith(lower));
}

/** yyyy-mm-dd formatted directly from local calendar components — deliberately not `Date#toISOString()`, which converts to UTC and can shift the date by a day in timezones ahead of UTC (e.g. IST). */
function formatIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Resolves a "month day" phrase to an ISO date, rolling over to next year if the date has already passed this year. */
function resolveMonthDay(
  monthToken: string,
  day: number,
  referenceDate = new Date(),
): string | null {
  const monthIndex = monthIndexFromToken(monthToken);
  if (monthIndex === -1 || !Number.isFinite(day) || day < 1 || day > 31) return null;

  let year = referenceDate.getFullYear();
  let candidate = new Date(year, monthIndex, day);
  const cutoff = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  if (candidate < cutoff) {
    year += 1;
    candidate = new Date(year, monthIndex, day);
  }
  return formatIsoDate(candidate.getFullYear(), candidate.getMonth(), candidate.getDate());
}

const MONTH_DAY_PATTERN = new RegExp(
  `(${MONTHS.join('|')}|${MONTHS.map((m) => m.slice(0, 3)).join('|')})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?`,
  'gi',
);

export function parseReservationVoiceInput(
  rawText: string,
  referenceDate = new Date(),
): ParsedReservationVoiceInput {
  const text = rawText.toLowerCase();
  const result: ParsedReservationVoiceInput = {};

  const adultsMatch = text.match(
    /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+adults?/,
  );
  if (adultsMatch) {
    const n = wordToNumber(adultsMatch[1]);
    if (n !== null) result.adults = n;
  }

  const childrenMatch = text.match(
    /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+child(?:ren)?/,
  );
  if (childrenMatch) {
    const n = wordToNumber(childrenMatch[1]);
    if (n !== null) result.children = n;
  }

  const fromMatch = text.match(/from\s+([a-z]+\.?\s+\d{1,2}(?:st|nd|rd|th)?)/);
  const toMatch = text.match(/to\s+([a-z]+\.?\s+\d{1,2}(?:st|nd|rd|th)?)/);

  const extractDate = (phrase: string): string | null => {
    const match = [...phrase.matchAll(MONTH_DAY_PATTERN)][0];
    if (!match) return null;
    return resolveMonthDay(match[1], Number(match[2]), referenceDate);
  };

  if (fromMatch) {
    const date = extractDate(fromMatch[1]);
    if (date) result.checkInDate = date;
  }
  if (toMatch) {
    const date = extractDate(toMatch[1]);
    if (date) result.checkOutDate = date;
  }

  // Fallback for phrasing without explicit "from"/"to" markers (e.g. "August
  // 10 through August 15"): take the first two month-day phrases in order.
  if (!result.checkInDate || !result.checkOutDate) {
    const allMatches = [...text.matchAll(MONTH_DAY_PATTERN)];
    const dates = allMatches
      .map((m) => resolveMonthDay(m[1], Number(m[2]), referenceDate))
      .filter((d): d is string => d !== null);

    if (!result.checkInDate && dates[0]) result.checkInDate = dates[0];
    if (!result.checkOutDate && dates[1]) result.checkOutDate = dates[1];
  }

  return result;
}
