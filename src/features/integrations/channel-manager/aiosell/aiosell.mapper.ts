/**
 * Pure Aiosell ⇄ PMS mapping. No prisma, no fetch — everything here is unit
 * tested in aiosell.mapper.test.ts.
 */
import { addDays, eachNight, toIsoDate } from '@/features/pms/data/stay-dates';

import type {
  AiosellInventoryPush,
  AiosellInventoryUpdate,
  AiosellNoShowChannel,
  AiosellRatesPush,
  AiosellRateUpdate,
  AiosellReservationWebhook,
} from './aiosell.schema';

// ---------------------------------------------------------------------------
// Outbound: compress day-by-day values into {startDate, endDate} ranges
// ---------------------------------------------------------------------------

export interface DailyValue {
  date: string; // YYYY-MM-DD
  value: number;
}

export interface ValueRange {
  startDate: string;
  endDate: string; // inclusive, as in Aiosell's payloads
  value: number;
}

/** Merges consecutive dates that carry the same value into one inclusive range. */
export function compressDailySeries(points: DailyValue[]): ValueRange[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const ranges: ValueRange[] = [];
  for (const point of sorted) {
    const last = ranges[ranges.length - 1];
    if (
      last &&
      last.value === point.value &&
      toIsoDate(addDays(new Date(last.endDate), 1)) === point.date
    ) {
      last.endDate = point.date;
    } else {
      ranges.push({ startDate: point.date, endDate: point.date, value: point.value });
    }
  }
  return ranges;
}

/**
 * Groups per-room ranges that share the exact same date span into one
 * update entry, so N room types with identical availability over a period
 * become a single `updates[]` item.
 */
function groupBySpan<T>(
  items: { startDate: string; endDate: string; entry: T }[],
): { startDate: string; endDate: string; entries: T[] }[] {
  const bySpan = new Map<string, { startDate: string; endDate: string; entries: T[] }>();
  for (const item of items) {
    const key = `${item.startDate}|${item.endDate}`;
    const group = bySpan.get(key) ?? {
      startDate: item.startDate,
      endDate: item.endDate,
      entries: [],
    };
    group.entries.push(item.entry);
    bySpan.set(key, group);
  }
  return [...bySpan.values()].sort(
    (a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate),
  );
}

export function buildInventoryPush(
  hotelCode: string,
  series: { roomCode: string; days: { date: string; available: number }[] }[],
): AiosellInventoryPush {
  const items = series.flatMap(({ roomCode, days }) =>
    compressDailySeries(days.map((d) => ({ date: d.date, value: d.available }))).map((r) => ({
      startDate: r.startDate,
      endDate: r.endDate,
      entry: { roomCode, available: r.value },
    })),
  );
  const updates: AiosellInventoryUpdate[] = groupBySpan(items).map((g) => ({
    startDate: g.startDate,
    endDate: g.endDate,
    rooms: g.entries,
  }));
  return { hotelCode, updates };
}

export function buildRatesPush(
  hotelCode: string,
  series: { roomCode: string; rateplanCode: string; days: { date: string; rate: number }[] }[],
): AiosellRatesPush {
  const items = series.flatMap(({ roomCode, rateplanCode, days }) =>
    compressDailySeries(days.map((d) => ({ date: d.date, value: d.rate }))).map((r) => ({
      startDate: r.startDate,
      endDate: r.endDate,
      entry: { roomCode, rateplanCode, rate: r.value },
    })),
  );
  const updates: AiosellRateUpdate[] = groupBySpan(items).map((g) => ({
    startDate: g.startDate,
    endDate: g.endDate,
    rates: g.entries,
  }));
  return { hotelCode, updates };
}

/**
 * One rate series per Aiosell rate plan of a room type: each plan sells at
 * the PMS nightly rate plus its fixed adjustment (never below 0), e.g. base
 * 3000 → single EP −300 = 2700, double CP +400 = 3400.
 */
export function ratePlanSeries(
  roomCode: string,
  plans: { code: string; adjustment: number }[],
  nightly: { date: string; rate: number }[],
): { roomCode: string; rateplanCode: string; days: { date: string; rate: number }[] }[] {
  return plans.map((plan) => ({
    roomCode,
    rateplanCode: plan.code,
    days: nightly.map((n) => ({
      date: n.date,
      rate: Math.round(Math.max(0, n.rate + plan.adjustment) * 100) / 100,
    })),
  }));
}

/** Splits `updates[]` into request-sized chunks (Aiosell rate limit). */
export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

// ---------------------------------------------------------------------------
// Inbound: reservation webhook → reservation rows
// ---------------------------------------------------------------------------

/** Parses "2026-12-20" or "2026-12-20T…" into a date-only UTC Date. */
export function parseAiosellDate(value: string | null | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value?.trim() ?? '');
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) || toIsoDate(date) !== match[0] ? null : date;
}

/** Room-code comparison is case/whitespace-insensitive. */
export function normalizeRoomCode(code: string): string {
  return code.trim().toUpperCase();
}

/** `bookingId` for the first room, `${bookingId}#2`, `#3`… for the rest. */
export function externalIdForRoom(bookingId: string, index: number): string {
  return index === 0 ? bookingId : `${bookingId}#${index + 1}`;
}

/**
 * Aiosell no-show channel key for an OTA name, or null when Aiosell's
 * no-show API doesn't support that channel (only Booking.com and
 * MakeMyTrip/Goibibo — "gommt" — per apidocs.aiosell.com).
 */
export function noShowChannel(channelName: string | null | undefined): AiosellNoShowChannel | null {
  const name = channelName ?? '';
  if (/booking\s*\.?\s*com/i.test(name)) return 'booking.com';
  if (/goibibo|make\s*my\s*trip|\bmmt\b|gommt|go-mmt/i.test(name)) return 'gommt';
  return null;
}

export interface MappedGuest {
  name: string;
  email: string | null;
  phone: string | null;
}

export function mapGuest(payload: AiosellReservationWebhook): MappedGuest {
  const first = payload.guest?.firstName ?? '';
  const last = payload.guest?.lastName ?? '';
  const name =
    `${first} ${last}`.trim() || payload.rooms?.find((r) => r.guestName)?.guestName || 'OTA guest';
  const phone = payload.guest?.phone?.replace(/[\s()-]/g, '') || null;
  const email = payload.guest?.email?.toLowerCase() || null;
  return { name, email, phone };
}

export interface MappedOtaRoom {
  externalBookingId: string;
  roomCode: string;
  roomTypeId: string;
  ratePlanCode: string | null;
  adults: number;
  children: number;
  rateSnapshot: number;
  isPrimary: boolean;
}

export interface MappedBooking {
  checkInDate: Date;
  checkOutDate: Date;
  guest: MappedGuest;
  channelName: string | null;
  cmBookingId: string | null;
  payAtHotel: boolean | null;
  notes: string | null;
  // Booking-level amounts, stored on the primary (#1) row only so totals
  // across a multi-room booking are never double-counted.
  otaAmountBeforeTax: number | null;
  otaTax: number | null;
  otaAmountAfterTax: number | null;
  rooms: MappedOtaRoom[];
}

export type MapBookingResult =
  { ok: true; booking: MappedBooking } | { ok: false; error: string; unmappedRoomCodes?: string[] };

function average(values: number[]): number | null {
  return values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Maps a book/modify payload onto one reservation per entry in `rooms[]`.
 * `roomTypeIdByCode` keys must be normalizeRoomCode()'d. Any room code we
 * can't map fails the whole booking — a partially imported multi-room
 * booking would be worse than an alert asking an admin to fix the mapping.
 */
export function mapBookingPayload(
  payload: AiosellReservationWebhook,
  roomTypeIdByCode: Map<string, string>,
): MapBookingResult {
  const checkInDate = parseAiosellDate(payload.checkin);
  const checkOutDate = parseAiosellDate(payload.checkout);
  if (!checkInDate || !checkOutDate) {
    return { ok: false, error: 'Missing or invalid checkin/checkout date.' };
  }
  if (checkOutDate <= checkInDate) {
    return { ok: false, error: 'checkout must be after checkin.' };
  }

  const rooms = payload.rooms ?? [];
  if (rooms.length === 0) {
    return { ok: false, error: 'Booking has no rooms[].' };
  }

  const unmapped = [
    ...new Set(
      rooms
        .map((r) => r.roomCode ?? '')
        .filter((code) => !code || !roomTypeIdByCode.has(normalizeRoomCode(code))),
    ),
  ];
  if (unmapped.length > 0) {
    return {
      ok: false,
      error: `Unmapped Aiosell room code${unmapped.length > 1 ? 's' : ''}: ${unmapped
        .map((c) => c || '(empty)')
        .join(', ')}`,
      unmappedRoomCodes: unmapped,
    };
  }

  const nights = eachNight(checkInDate, checkOutDate).length;
  const amount = payload.amount ?? {};
  const fallbackRate =
    amount.amountBeforeTax != null ? amount.amountBeforeTax / (nights * rooms.length) : 0;

  return {
    ok: true,
    booking: {
      checkInDate,
      checkOutDate,
      guest: mapGuest(payload),
      channelName: payload.channel || null,
      cmBookingId: payload.cmBookingId || null,
      payAtHotel: payload.pah ?? null,
      notes: payload.specialRequests || null,
      otaAmountBeforeTax: amount.amountBeforeTax ?? null,
      otaTax: amount.tax ?? null,
      otaAmountAfterTax: amount.amountAfterTax ?? null,
      rooms: rooms.map((room, index) => {
        const code = normalizeRoomCode(room.roomCode!);
        const sellRates = (room.prices ?? [])
          .map((p) => p.sellRate)
          .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        return {
          externalBookingId: externalIdForRoom(payload.bookingId, index),
          roomCode: code,
          roomTypeId: roomTypeIdByCode.get(code)!,
          ratePlanCode: room.rateplanCode || null,
          adults: Math.max(1, Math.round(room.occupancy?.adults ?? 1)),
          children: Math.max(0, Math.round(room.occupancy?.children ?? 0)),
          rateSnapshot: round2(average(sellRates) ?? fallbackRate),
          isPrimary: index === 0,
        };
      }),
    },
  };
}

/**
 * Pulls the reservation list out of a `/api/v2/cm/data` response. The docs
 * show a bare array; `data` / `reservations` envelopes are accepted too.
 */
export function extractReservationList(response: unknown): unknown[] {
  if (Array.isArray(response)) return response;
  if (response && typeof response === 'object') {
    const obj = response as Record<string, unknown>;
    for (const candidate of [
      obj.reservations,
      obj.data,
      (obj.data as Record<string, unknown> | undefined)?.reservations,
    ]) {
      if (Array.isArray(candidate)) return candidate;
    }
  }
  return [];
}
