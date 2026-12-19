/** Pure helpers for the Aiosell reconcile job (unit-tested without a DB). */
import { toIsoDate } from '@/features/pms/data/stay-dates';

import { normalizeRoomCode, parseAiosellDate } from './aiosell.mapper';
import { aiosellReservationWebhookSchema, type AiosellReservationWebhook } from './aiosell.schema';

/**
 * Normalizes one item from the data endpoint into a webhook-shaped payload.
 * TODO(aiosell §9.5): item shape unconfirmed — assumed to mirror the webhook,
 * with a `status` ("Confirmed"/"Cancelled") instead of `action`.
 */
export function toWebhookPayload(
  item: unknown,
  hotelCode: string,
): AiosellReservationWebhook | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;
  const status = typeof raw.status === 'string' ? raw.status : '';
  const action = raw.action ?? (/cancel/i.test(status) ? 'cancel' : 'book');
  const parsed = aiosellReservationWebhookSchema.safeParse({
    hotelCode,
    ...raw,
    action: action === 'modify' ? 'book' : action,
  });
  return parsed.success ? parsed.data : null;
}

interface PmsRow {
  externalBookingId: string | null;
  status: string;
  checkInDate: Date;
  checkOutDate: Date;
  roomType: { cmRoomCode: string | null };
}

/** Human-readable differences between Aiosell's view and ours (empty = in sync). */
export function describeMismatch(remote: AiosellReservationWebhook, rows: PmsRow[]): string[] {
  const issues: string[] = [];
  const active = rows.filter((r) => r.status !== 'CANCELLED');
  if (remote.action === 'cancel') {
    if (active.some((r) => r.status === 'CONFIRMED' || r.status === 'CHECKED_IN')) {
      issues.push('Aiosell says cancelled, PMS still has it active');
    }
    return issues;
  }
  if (active.length === 0) {
    issues.push('Aiosell says confirmed, PMS has it cancelled');
    return issues;
  }
  const checkIn = parseAiosellDate(remote.checkin);
  const checkOut = parseAiosellDate(remote.checkout);
  const primary = active[0];
  if (checkIn && toIsoDate(primary.checkInDate) !== toIsoDate(checkIn)) {
    issues.push(`check-in Aiosell ${toIsoDate(checkIn)} vs PMS ${toIsoDate(primary.checkInDate)}`);
  }
  if (checkOut && toIsoDate(primary.checkOutDate) !== toIsoDate(checkOut)) {
    issues.push(
      `check-out Aiosell ${toIsoDate(checkOut)} vs PMS ${toIsoDate(primary.checkOutDate)}`,
    );
  }
  const remoteRooms = remote.rooms?.length ?? 0;
  if (remoteRooms > 0 && remoteRooms !== rows.length) {
    issues.push(`rooms Aiosell ${remoteRooms} vs PMS ${rows.length}`);
  }
  const remoteCodes = (remote.rooms ?? [])
    .map((r) => normalizeRoomCode(r.roomCode ?? ''))
    .sort()
    .join(',');
  const localCodes = rows
    .map((r) => normalizeRoomCode(r.roomType.cmRoomCode ?? ''))
    .sort()
    .join(',');
  if (remoteRooms > 0 && remoteCodes !== localCodes) {
    issues.push(`room codes Aiosell ${remoteCodes} vs PMS ${localCodes}`);
  }
  return issues;
}
