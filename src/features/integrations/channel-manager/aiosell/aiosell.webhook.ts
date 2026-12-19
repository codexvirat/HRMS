/**
 * Aiosell reservation webhook processing (book / modify / cancel), shared by
 * the webhook route and the hourly reconcile job.
 *
 * Ground rules:
 * - An OTA booking is never rejected for lack of inventory — the OTA has
 *   already sold it. It is stored with needsAttention = true and an alert.
 * - Everything is idempotent on Reservation.externalBookingId (unique per
 *   org): a re-delivered `book` is a no-op success, `cancel` of an unknown
 *   booking is a success.
 * - Inventory-changing writes run under withRoomTypeLocks, same as the
 *   front desk, so the two can't race.
 * - Outbound inventory pushes happen AFTER this returns (the caller pushes
 *   `affected`), never inside the transaction.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

import { logAudit } from '@/core/infrastructure/auth/audit-log';
import { prisma } from '@/core/infrastructure/db/prisma';
import { Prisma } from '@/generated/prisma/client';
import { upsertCustomerFromContact } from '@/features/crm/actions/customer-sync.action';
import { getRoomTypeAvailability, soldOutNights } from '@/features/pms/data/availability';
import { withRoomTypeLocks } from '@/features/pms/data/booking-lock';
import { getAvailableRooms } from '@/features/pms/data/reservations';
import { toIsoDate } from '@/features/pms/data/stay-dates';

import {
  mapBookingPayload,
  normalizeRoomCode,
  type MappedBooking,
  type MappedGuest,
  type MappedOtaRoom,
} from './aiosell.mapper';
import {
  AIOSELL_ACK_MESSAGES,
  AIOSELL_PROVIDER,
  aiosellCredentialsSchema,
  stripCardData,
  type AiosellReservationWebhook,
} from './aiosell.schema';

export interface AffectedRange {
  roomTypeId: string;
  from: Date;
  to: Date;
}

export interface ProcessOutcome {
  success: boolean;
  message: string;
  affected: AffectedRange[];
}

type Tx = Prisma.TransactionClient;

// ---------------------------------------------------------------------------
// Authentication: secret in the URL path + hotelCode in the body
// ---------------------------------------------------------------------------

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

/** Constant-time comparison (hashing first makes lengths equal). */
export function secretsMatch(provided: string, expected: string): boolean {
  return timingSafeEqual(digest(provided), digest(expected));
}

/**
 * Checks an `Authorization: Basic base64(user:pass)` header against the
 * connection's Aiosell credentials, in constant time.
 */
export function basicAuthMatches(
  header: string | null | undefined,
  username: string,
  password: string,
): boolean {
  const match = /^Basic\s+(.+)$/i.exec(header?.trim() ?? '');
  if (!match) return false;
  let decoded: string;
  try {
    decoded = Buffer.from(match[1], 'base64').toString('utf8');
  } catch {
    return false;
  }
  return secretsMatch(decoded, `${username}:${password}`);
}

/**
 * Finds the AIOSELL connection whose webhookSecret matches the URL secret
 * AND whose hotelCode matches the payload — and, when the connection has
 * verifyWebhookAuth on, whose username/password match the Basic auth header.
 * Null → 401.
 */
export async function findConnectionForWebhook(
  secret: string,
  hotelCode: string,
  authorizationHeader?: string | null,
): Promise<{ organizationId: string; connectionId: string } | null> {
  if (!secret || !hotelCode) return null;
  const candidates = await prisma.channelConnection.findMany({
    where: { channel: 'AIOSELL', credentials: { path: ['hotelCode'], equals: hotelCode } },
    select: { id: true, organizationId: true, credentials: true },
  });
  let match: { organizationId: string; connectionId: string } | null = null;
  for (const candidate of candidates) {
    const parsed = aiosellCredentialsSchema.safeParse(candidate.credentials ?? {});
    // Compare against every candidate (no early exit) to keep timing flat.
    const ok =
      parsed.success &&
      secretsMatch(secret, parsed.data.webhookSecret) &&
      (!parsed.data.verifyWebhookAuth ||
        basicAuthMatches(authorizationHeader, parsed.data.username, parsed.data.password));
    if (ok && !match) {
      match = { organizationId: candidate.organizationId, connectionId: candidate.id };
    }
  }
  return match;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function notifyOrg(
  organizationId: string,
  data: { type: string; title: string; message: string; link?: string },
) {
  try {
    await prisma.notification.create({
      data: { organizationId, ...data, message: data.message.slice(0, 1000) },
    });
  } catch (error) {
    console.error('[aiosell] failed to create notification', error);
  }
}

function formatDates(dates: Date[]): string {
  return dates.map(toIsoDate).join(', ');
}

/** All rows of an OTA booking: `bookingId`, `bookingId#2`, `#3`… in room order. */
async function findBookingRows(db: Tx | typeof prisma, organizationId: string, bookingId: string) {
  const rows = await db.reservation.findMany({
    where: {
      organizationId,
      OR: [
        { externalBookingId: bookingId },
        { externalBookingId: { startsWith: `${bookingId}#` } },
      ],
    },
  });
  const index = (externalId: string | null) =>
    externalId === bookingId ? 0 : Number(externalId?.slice(bookingId.length + 1)) - 1;
  return rows
    .filter((r) => Number.isInteger(index(r.externalBookingId)))
    .sort((a, b) => index(a.externalBookingId) - index(b.externalBookingId));
}

async function upsertGuest(organizationId: string, guest: MappedGuest) {
  let existing = guest.phone
    ? await prisma.guest.findFirst({ where: { organizationId, phone: guest.phone } })
    : null;
  if (!existing && guest.email) {
    existing = await prisma.guest.findFirst({
      where: { organizationId, email: { equals: guest.email, mode: 'insensitive' } },
    });
  }
  if (existing) {
    if ((!existing.email && guest.email) || (!existing.phone && guest.phone)) {
      existing = await prisma.guest.update({
        where: { id: existing.id },
        data: {
          email: existing.email ?? guest.email,
          phone: existing.phone ?? guest.phone,
        },
      });
    }
  } else {
    existing = await prisma.guest.create({
      data: { organizationId, name: guest.name, email: guest.email, phone: guest.phone },
    });
  }

  // Same CRM hook the front desk feeds (never throws); no spend until checkout.
  if (existing.phone) {
    await upsertCustomerFromContact(organizationId, {
      phone: existing.phone,
      name: existing.name,
      email: existing.email,
    });
  }
  return existing;
}

async function roomTypeIdsByCode(organizationId: string) {
  const roomTypes = await prisma.roomType.findMany({
    where: { organizationId, cmRoomCode: { not: null } },
    select: { id: true, name: true, cmRoomCode: true },
  });
  return {
    byCode: new Map(roomTypes.map((rt) => [normalizeRoomCode(rt.cmRoomCode!), rt.id])),
    nameById: new Map(roomTypes.map((rt) => [rt.id, rt.name])),
  };
}

interface AttentionFlag {
  reservationId: string;
  reason: string;
  overbooked: boolean;
}

/** Availability check for one OTA room inside the lock → attention reasons (never rejects). */
async function attentionReasons(
  tx: Tx,
  organizationId: string,
  booking: MappedBooking,
  room: MappedOtaRoom,
  typeName: string,
  guestBlacklisted: boolean,
  excludeReservationId?: string,
) {
  const nights = await getRoomTypeAvailability(
    tx,
    organizationId,
    room.roomTypeId,
    booking.checkInDate,
    booking.checkOutDate,
    { excludeReservationId },
  );
  const soldOut = soldOutNights(nights);
  const reasons: string[] = [];
  if (soldOut.length > 0)
    reasons.push(`Overbooked: no free ${typeName} on ${formatDates(soldOut)}`);
  if (guestBlacklisted) reasons.push('Guest is blacklisted');
  return { overbooked: soldOut.length > 0, reasons };
}

function otaFields(booking: MappedBooking, room: MappedOtaRoom) {
  return {
    source: 'OTA' as const,
    channelName: booking.channelName,
    cmBookingId: booking.cmBookingId,
    payAtHotel: booking.payAtHotel,
    otaAmountBeforeTax: room.isPrimary ? booking.otaAmountBeforeTax : null,
    otaTax: room.isPrimary ? booking.otaTax : null,
    ratePlanCode: room.ratePlanCode,
    otaAmountAfterTax: room.isPrimary ? booking.otaAmountAfterTax : null,
    adults: room.adults,
    children: room.children,
    rateSnapshot: room.rateSnapshot,
    notes: booking.notes,
  };
}

async function createOtaRow(
  tx: Tx,
  organizationId: string,
  guestId: string,
  guestBlacklisted: boolean,
  booking: MappedBooking,
  room: MappedOtaRoom,
  typeName: string,
): Promise<AttentionFlag | null> {
  const { overbooked, reasons } = await attentionReasons(
    tx,
    organizationId,
    booking,
    room,
    typeName,
    guestBlacklisted,
  );
  const created = await tx.reservation.create({
    data: {
      ...otaFields(booking, room),
      organizationId,
      guestId,
      roomTypeId: room.roomTypeId,
      roomId: null, // OTA bookings are per room type; staff assign a number.
      checkInDate: booking.checkInDate,
      checkOutDate: booking.checkOutDate,
      externalBookingId: room.externalBookingId,
      needsAttention: reasons.length > 0,
      attentionReason: reasons.join('; ') || null,
    },
    select: { id: true },
  });
  return reasons.length > 0
    ? { reservationId: created.id, reason: reasons.join('; '), overbooked }
    : null;
}

async function raiseAttentionAlerts(
  organizationId: string,
  bookingId: string,
  channel: string | null,
  flags: AttentionFlag[],
) {
  for (const flag of flags) {
    await notifyOrg(organizationId, {
      type: flag.overbooked ? 'OTA_OVERBOOKED' : 'OTA_NEEDS_ATTENTION',
      title: flag.overbooked
        ? `URGENT: OTA overbooking (${channel ?? 'OTA'} ${bookingId})`
        : `OTA booking needs attention (${channel ?? 'OTA'} ${bookingId})`,
      message: flag.reason,
      link: `/pms/reservations/${flag.reservationId}`,
    });
    try {
      await logAudit({
        action: flag.overbooked ? 'ota.overbooked' : 'ota.needs_attention',
        entityType: 'Reservation',
        entityId: flag.reservationId,
        organizationId,
        metadata: { bookingId, channel, reason: flag.reason },
      });
    } catch (error) {
      console.error('[aiosell] failed to write audit log', error);
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function mapOrFail(
  organizationId: string,
  payload: AiosellReservationWebhook,
): Promise<
  | { ok: true; booking: MappedBooking; nameById: Map<string, string> }
  | { ok: false; outcome: ProcessOutcome }
> {
  const { byCode, nameById } = await roomTypeIdsByCode(organizationId);
  const mapped = mapBookingPayload(payload, byCode);
  if (mapped.ok) return { ok: true, booking: mapped.booking, nameById };

  if (mapped.unmappedRoomCodes) {
    await notifyOrg(organizationId, {
      type: 'CHANNEL_UNMAPPED_ROOM',
      title: `Unmapped Aiosell room code ${mapped.unmappedRoomCodes.join(', ')}`,
      message: `${payload.channel ?? 'OTA'} booking ${payload.bookingId} was NOT imported because its room code isn't mapped to a room type. Map it under Integrations → Channels, then ask Aiosell to resend the booking (or wait for the hourly reconcile).`,
      link: '/integrations/channels',
    });
  }
  // Aiosell retries a delivery it couldn't hand over 3× (15s apart); a 200
  // with success:false is reported back rather than retried endlessly. The
  // hourly reconcile re-imports it once the mapping is fixed.
  // TODO(aiosell): confirm whether success:false triggers their retries.
  return { ok: false, outcome: { success: false, message: mapped.error, affected: [] } };
}

// ---------------------------------------------------------------------------
// book / modify / cancel
// ---------------------------------------------------------------------------

async function processBook(
  organizationId: string,
  payload: AiosellReservationWebhook,
): Promise<ProcessOutcome> {
  const ack = { success: true, message: AIOSELL_ACK_MESSAGES.book };
  const existing = await prisma.reservation.findFirst({
    where: { organizationId, externalBookingId: payload.bookingId },
    select: { id: true },
  });
  if (existing) return { ...ack, affected: [] }; // duplicate delivery

  const mapped = await mapOrFail(organizationId, payload);
  if (!mapped.ok) return mapped.outcome;
  const { booking, nameById } = mapped;
  const guest = await upsertGuest(organizationId, booking.guest);

  let flags: AttentionFlag[] | null;
  try {
    flags = await withRoomTypeLocks(
      organizationId,
      booking.rooms.map((r) => r.roomTypeId),
      async (tx) => {
        const dup = await tx.reservation.findFirst({
          where: { organizationId, externalBookingId: payload.bookingId },
          select: { id: true },
        });
        if (dup) return null;
        const out: AttentionFlag[] = [];
        for (const room of booking.rooms) {
          const flag = await createOtaRow(
            tx,
            organizationId,
            guest.id,
            guest.blacklisted,
            booking,
            room,
            nameById.get(room.roomTypeId) ?? 'room',
          );
          if (flag) out.push(flag);
        }
        return out;
      },
    );
  } catch (error) {
    if (isUniqueViolation(error)) return { ...ack, affected: [] };
    throw error;
  }
  if (flags === null) return { ...ack, affected: [] };

  await raiseAttentionAlerts(organizationId, payload.bookingId, booking.channelName, flags);
  return {
    ...ack,
    affected: booking.rooms.map((r) => ({
      roomTypeId: r.roomTypeId,
      from: booking.checkInDate,
      to: booking.checkOutDate,
    })),
  };
}

async function processModify(
  organizationId: string,
  payload: AiosellReservationWebhook,
): Promise<ProcessOutcome> {
  const current = await findBookingRows(prisma, organizationId, payload.bookingId);
  if (current.length === 0) {
    const outcome = await processBook(organizationId, payload);
    return outcome.success ? { ...outcome, message: AIOSELL_ACK_MESSAGES.modify } : outcome;
  }

  const mapped = await mapOrFail(organizationId, payload);
  if (!mapped.ok) return mapped.outcome;
  const { booking, nameById } = mapped;
  const guest = await prisma.guest.findUniqueOrThrow({ where: { id: current[0].guestId } });

  const lockIds = [...current.map((r) => r.roomTypeId), ...booking.rooms.map((r) => r.roomTypeId)];
  const affected: AffectedRange[] = [];
  const flags = await withRoomTypeLocks(organizationId, lockIds, async (tx) => {
    const rows = await findBookingRows(tx, organizationId, payload.bookingId);
    const out: AttentionFlag[] = [];
    const count = Math.max(rows.length, booking.rooms.length);

    for (let i = 0; i < count; i++) {
      const row = rows[i];
      const room = booking.rooms[i];

      if (row && row.status !== 'CONFIRMED') {
        // Already in house / departed / cancelled / no-show: don't silently
        // rewrite history — flag it for a human.
        const reason = `OTA sent a modification while this reservation was ${row.status}; review manually.`;
        await tx.reservation.update({
          where: { id: row.id },
          data: { needsAttention: true, attentionReason: reason },
        });
        out.push({ reservationId: row.id, reason, overbooked: false });
        continue;
      }

      if (row && room) {
        const typeName = nameById.get(room.roomTypeId) ?? 'room';
        const { overbooked, reasons } = await attentionReasons(
          tx,
          organizationId,
          booking,
          room,
          typeName,
          guest.blacklisted,
          row.id,
        );
        // Keep the assigned room only if it's still the right type and free.
        let roomId: string | null = null;
        if (row.roomId && row.roomTypeId === room.roomTypeId) {
          const free = await getAvailableRooms(
            organizationId,
            room.roomTypeId,
            booking.checkInDate,
            booking.checkOutDate,
            row.id,
            tx,
          );
          roomId = free.some((r) => r.id === row.roomId) ? row.roomId : null;
        }
        await tx.reservation.update({
          where: { id: row.id },
          data: {
            ...otaFields(booking, room),
            roomTypeId: room.roomTypeId,
            roomId,
            checkInDate: booking.checkInDate,
            checkOutDate: booking.checkOutDate,
            needsAttention: reasons.length > 0,
            attentionReason: reasons.join('; ') || null,
          },
        });
        if (reasons.length > 0) {
          out.push({ reservationId: row.id, reason: reasons.join('; '), overbooked });
        }
        affected.push(
          { roomTypeId: row.roomTypeId, from: row.checkInDate, to: row.checkOutDate },
          { roomTypeId: room.roomTypeId, from: booking.checkInDate, to: booking.checkOutDate },
        );
      } else if (room) {
        const flag = await createOtaRow(
          tx,
          organizationId,
          guest.id,
          guest.blacklisted,
          booking,
          room,
          nameById.get(room.roomTypeId) ?? 'room',
        );
        if (flag) out.push(flag);
        affected.push({
          roomTypeId: room.roomTypeId,
          from: booking.checkInDate,
          to: booking.checkOutDate,
        });
      } else if (row) {
        // Room removed from the booking.
        await tx.reservation.update({ where: { id: row.id }, data: { status: 'CANCELLED' } });
        affected.push({ roomTypeId: row.roomTypeId, from: row.checkInDate, to: row.checkOutDate });
      }
    }
    return out;
  });

  await raiseAttentionAlerts(organizationId, payload.bookingId, booking.channelName, flags);
  return { success: true, message: AIOSELL_ACK_MESSAGES.modify, affected };
}

async function processCancel(
  organizationId: string,
  payload: AiosellReservationWebhook,
): Promise<ProcessOutcome> {
  const ack = { success: true, message: AIOSELL_ACK_MESSAGES.cancel };
  const rows = await findBookingRows(prisma, organizationId, payload.bookingId);
  const affected: AffectedRange[] = [];
  const flags: AttentionFlag[] = [];

  for (const row of rows) {
    if (row.status === 'CONFIRMED') {
      // Conditional update so a concurrent check-in can't be overwritten.
      const { count } = await prisma.reservation.updateMany({
        where: { id: row.id, status: 'CONFIRMED' },
        data: { status: 'CANCELLED' },
      });
      if (count > 0) {
        affected.push({ roomTypeId: row.roomTypeId, from: row.checkInDate, to: row.checkOutDate });
        continue;
      }
    }
    if (row.status === 'CHECKED_IN' || row.status === 'CHECKED_OUT') {
      const reason = `OTA cancelled this booking after ${row.status === 'CHECKED_IN' ? 'check-in' : 'check-out'}; review manually.`;
      await prisma.reservation.update({
        where: { id: row.id },
        data: { needsAttention: true, attentionReason: reason },
      });
      flags.push({ reservationId: row.id, reason, overbooked: false });
    }
    // CANCELLED / NO_SHOW: already terminal — nothing to do (idempotent).
  }

  await raiseAttentionAlerts(organizationId, payload.bookingId, payload.channel ?? null, flags);
  return { ...ack, affected }; // unknown booking → success, nothing affected
}

/** Dispatches one parsed Aiosell reservation payload. Throws only on unexpected errors. */
export function processAiosellReservation(
  organizationId: string,
  payload: AiosellReservationWebhook,
): Promise<ProcessOutcome> {
  switch (payload.action) {
    case 'book':
      return processBook(organizationId, payload);
    case 'modify':
      return processModify(organizationId, payload);
    case 'cancel':
      return processCancel(organizationId, payload);
  }
}

/**
 * Logs the delivery as a ChannelWebhookEvent, processes it, and marks the
 * event PROCESSED / FAILED. Re-throws unexpected errors (→ HTTP 500 so
 * Aiosell retries) after marking the event FAILED.
 */
export async function handleAiosellEvent(
  organizationId: string,
  payload: AiosellReservationWebhook,
  rawPayload: unknown,
): Promise<ProcessOutcome> {
  const event = await prisma.channelWebhookEvent.create({
    data: {
      organizationId,
      provider: AIOSELL_PROVIDER,
      action: payload.action,
      externalId: payload.bookingId,
      // Never persist OTA card data, even encrypted.
      payload: stripCardData(rawPayload) as Prisma.InputJsonValue,
      status: 'RECEIVED',
    },
  });

  try {
    const outcome = await processAiosellReservation(organizationId, payload);
    await prisma.channelWebhookEvent.update({
      where: { id: event.id },
      data: {
        status: outcome.success ? 'PROCESSED' : 'FAILED',
        error: outcome.success ? null : outcome.message,
        processedAt: new Date(),
      },
    });
    return outcome;
  } catch (error) {
    await prisma.channelWebhookEvent
      .update({
        where: { id: event.id },
        data: {
          status: 'FAILED',
          error: (error instanceof Error ? error.message : String(error)).slice(0, 2000),
          processedAt: new Date(),
        },
      })
      .catch(() => undefined);
    throw error;
  }
}
