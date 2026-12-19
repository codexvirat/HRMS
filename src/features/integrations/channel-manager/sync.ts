/**
 * Outbound channel-manager sync (PMS → Aiosell → OTAs).
 *
 * Every export here is safe to call right after a successful DB write: it
 * never throws into the caller, so a failed push can never roll back or
 * fail a reservation. Failures land in ChannelSyncLog, and an org-wide
 * Notification is raised when pushes fail 3 times in a row. The nightly
 * full resync (POST /api/v1/channel/aiosell/resync) heals anything missed.
 */
import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';
import { getRoomTypesAvailability } from '@/features/pms/data/availability';
import { computeStayTotal } from '@/features/pms/data/pricing';
import { addDays, toDateOnly, toIsoDate } from '@/features/pms/data/stay-dates';

import { AiosellClient, type AiosellCallResult, type SyncLogEntry } from './aiosell/aiosell.client';
import {
  buildInventoryPush,
  buildRatesPush,
  noShowChannel,
  ratePlanSeries,
} from './aiosell/aiosell.mapper';
import {
  AIOSELL_PROVIDER,
  aiosellCredentialsSchema,
  type AiosellCredentials,
} from './aiosell/aiosell.schema';

const CONSECUTIVE_FAILURES_BEFORE_ALERT = 3;
export const SYNC_HORIZON_DAYS = 365;

export interface AiosellContext {
  connectionId: string;
  credentials: AiosellCredentials;
  client: AiosellClient;
}

/** Writes one ChannelSyncLog row. Request/response never contain credentials (see AiosellClient). */
function syncLogger(organizationId: string) {
  return async (entry: SyncLogEntry) => {
    await prisma.channelSyncLog.create({
      data: {
        organizationId,
        provider: AIOSELL_PROVIDER,
        kind: entry.kind,
        request: entry.request as Prisma.InputJsonValue,
        response: (entry.response ?? undefined) as Prisma.InputJsonValue | undefined,
        success: entry.success,
        error: entry.error?.slice(0, 2000),
      },
    });
  };
}

/**
 * The org's Aiosell connection, if it is CONNECTED with valid credentials.
 * `requireConnected: false` is for the setup screen's "Test connection",
 * which runs before the connection is marked CONNECTED.
 */
export async function getAiosellContext(
  organizationId: string,
  opts: { requireConnected?: boolean; fetchImpl?: typeof fetch } = {},
): Promise<AiosellContext | null> {
  const connection = await prisma.channelConnection.findFirst({
    where: {
      organizationId,
      channel: 'AIOSELL',
      ...(opts.requireConnected === false ? {} : { status: 'CONNECTED' }),
    },
  });
  if (!connection) return null;
  const parsed = aiosellCredentialsSchema.safeParse(connection.credentials ?? {});
  if (!parsed.success) return null;
  return {
    connectionId: connection.id,
    credentials: parsed.data,
    client: new AiosellClient(parsed.data, {
      log: syncLogger(organizationId),
      fetch: opts.fetchImpl,
    }),
  };
}

/** Never push the past: start at yesterday (UTC) to cover hotels ahead of UTC (e.g. IST). */
function clampRange(from: Date, to: Date): { from: Date; to: Date } | null {
  const earliest = addDays(toDateOnly(new Date()), -1);
  const start = toDateOnly(from) < earliest ? earliest : toDateOnly(from);
  const end = toDateOnly(to);
  return end > start ? { from: start, to: end } : null;
}

async function afterPush(
  organizationId: string,
  ctx: AiosellContext,
  label: string,
  result: AiosellCallResult,
) {
  await prisma.channelConnection.update({
    where: { id: ctx.connectionId },
    data: {
      lastSyncAt: new Date(),
      lastSyncNote: result.success
        ? `${label} pushed to Aiosell.`
        : `${label} push failed: ${result.error ?? 'unknown error'}`.slice(0, 500),
    },
  });
  if (!result.success) await alertOnRepeatedFailures(organizationId);
}

/**
 * Raises one Notification when the latest pushes are exactly N failures in
 * a row (not on every failure after that, to avoid spamming the bell).
 */
async function alertOnRepeatedFailures(organizationId: string) {
  const recent = await prisma.channelSyncLog.findMany({
    where: {
      organizationId,
      provider: AIOSELL_PROVIDER,
      kind: { in: ['INVENTORY', 'RATES', 'NOSHOW'] },
    },
    orderBy: { createdAt: 'desc' },
    take: CONSECUTIVE_FAILURES_BEFORE_ALERT + 1,
    select: { success: true, error: true },
  });
  const streak = recent.slice(0, CONSECUTIVE_FAILURES_BEFORE_ALERT);
  const before = recent[CONSECUTIVE_FAILURES_BEFORE_ALERT];
  if (
    streak.length === CONSECUTIVE_FAILURES_BEFORE_ALERT &&
    streak.every((r) => !r.success) &&
    (!before || before.success)
  ) {
    await prisma.notification.create({
      data: {
        organizationId,
        type: 'CHANNEL_SYNC_FAILED',
        title: 'Aiosell sync is failing',
        message: `The last ${CONSECUTIVE_FAILURES_BEFORE_ALERT} pushes to Aiosell failed (latest: ${
          streak[0].error ?? 'unknown error'
        }). OTA availability may be out of date — check Integrations → Channels.`.slice(0, 1000),
        link: '/integrations/channels',
      },
    });
  }
}

async function safely(label: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    console.error(`[channel-manager] ${label} failed`, error);
  }
}

/** Pushes per-night availability for the given room types over [from, to). */
export async function pushInventoryForRange(
  organizationId: string,
  roomTypeIds: string[],
  from: Date,
  to: Date,
  opts: { ctx?: AiosellContext } = {},
): Promise<AiosellCallResult | null> {
  let result: AiosellCallResult | null = null;
  await safely('inventory push', async () => {
    const range = clampRange(from, to);
    if (!range || roomTypeIds.length === 0) return;
    const ctx = opts.ctx ?? (await getAiosellContext(organizationId));
    if (!ctx) return;

    const roomTypes = await prisma.roomType.findMany({
      where: { organizationId, id: { in: [...new Set(roomTypeIds)] }, cmRoomCode: { not: null } },
      select: { id: true, cmRoomCode: true },
    });
    if (roomTypes.length === 0) return;

    const availability = await getRoomTypesAvailability(
      prisma,
      organizationId,
      roomTypes.map((rt) => rt.id),
      range.from,
      range.to,
    );
    const payload = buildInventoryPush(
      ctx.credentials.hotelCode,
      roomTypes.map((rt) => ({
        roomCode: rt.cmRoomCode!,
        days: (availability.get(rt.id) ?? []).map((n) => ({
          date: toIsoDate(n.date),
          available: n.available,
        })),
      })),
    );
    result = await ctx.client.pushInventory(payload);
    await afterPush(organizationId, ctx, 'Inventory', result);
  });
  return result;
}

/**
 * Pushes per-night rates for every mapped rate plan of the given room types
 * over [from, to): (RateOverride, else baseRate) + the plan's adjustment.
 */
export async function pushRatesForRange(
  organizationId: string,
  roomTypeIds: string[],
  from: Date,
  to: Date,
  opts: { ctx?: AiosellContext } = {},
): Promise<AiosellCallResult | null> {
  let result: AiosellCallResult | null = null;
  await safely('rates push', async () => {
    const range = clampRange(from, to);
    if (!range || roomTypeIds.length === 0) return;
    const ctx = opts.ctx ?? (await getAiosellContext(organizationId));
    if (!ctx) return;

    const roomTypes = await prisma.roomType.findMany({
      where: {
        organizationId,
        id: { in: [...new Set(roomTypeIds)] },
        cmRoomCode: { not: null },
        ratePlans: { some: {} },
      },
      select: {
        id: true,
        cmRoomCode: true,
        ratePlans: { select: { code: true, adjustment: true }, orderBy: { code: 'asc' } },
      },
    });
    if (roomTypes.length === 0) return;

    const series = (
      await Promise.all(
        roomTypes.map(async (rt) => {
          const { nightlyRates } = await computeStayTotal(
            organizationId,
            rt.id,
            range.from,
            range.to,
          );
          return ratePlanSeries(
            rt.cmRoomCode!,
            rt.ratePlans.map((p) => ({ code: p.code, adjustment: Number(p.adjustment) })),
            nightlyRates.map((n) => ({ date: toIsoDate(n.date), rate: n.rate })),
          );
        }),
      )
    ).flat();
    result = await ctx.client.pushRates(buildRatesPush(ctx.credentials.hotelCode, series));
    await afterPush(organizationId, ctx, 'Rates', result);
  });
  return result;
}

/** Every mapped room type, inventory then rates, today → +days. */
export async function fullResync(
  organizationId: string,
  days = SYNC_HORIZON_DAYS,
): Promise<{ inventory: AiosellCallResult | null; rates: AiosellCallResult | null }> {
  const empty = { inventory: null, rates: null };
  try {
    const ctx = await getAiosellContext(organizationId);
    if (!ctx) return empty;
    const roomTypes = await prisma.roomType.findMany({
      where: { organizationId, cmRoomCode: { not: null } },
      select: { id: true },
    });
    const ids = roomTypes.map((rt) => rt.id);
    const from = toDateOnly(new Date());
    const to = addDays(from, days);
    const inventory = await pushInventoryForRange(organizationId, ids, from, to, { ctx });
    const rates = await pushRatesForRange(organizationId, ids, from, to, { ctx });
    return { inventory, rates };
  } catch (error) {
    console.error('[channel-manager] full resync failed', error);
    return empty;
  }
}

/** today → +365 for the given types — for room create/delete/status/type changes. */
export function pushInventoryForHorizon(organizationId: string, roomTypeIds: string[]) {
  const from = toDateOnly(new Date());
  return pushInventoryForRange(organizationId, roomTypeIds, from, addDays(from, SYNC_HORIZON_DAYS));
}

/**
 * Reports a no-show to Aiosell for OTA reservations from the channels its
 * no-show API supports (Booking.com, MakeMyTrip/Goibibo). Never throws.
 */
export async function pushNoShowIfApplicable(
  organizationId: string,
  reservation: { source: string; channelName: string | null; externalBookingId: string | null },
): Promise<void> {
  await safely('no-show push', async () => {
    if (reservation.source !== 'OTA' || !reservation.externalBookingId) return;
    const channel = noShowChannel(reservation.channelName);
    if (!channel) return;
    const ctx = await getAiosellContext(organizationId);
    if (!ctx) return;
    // Multi-room siblings share the OTA booking id before the "#n" suffix.
    const bookingId = reservation.externalBookingId.split('#')[0];
    const result = await ctx.client.pushNoShow(bookingId, channel);
    await afterPush(organizationId, ctx, 'No-show', result);
  });
}

/**
 * Pushes inventory for every (roomType, [from, to)) a webhook / reconcile
 * touched — one push per type covering the union of its ranges.
 */
export async function pushAffectedInventory(
  organizationId: string,
  affected: { roomTypeId: string; from: Date; to: Date }[],
): Promise<void> {
  if (affected.length === 0) return;
  const byType = new Map<string, { from: Date; to: Date }>();
  for (const a of affected) {
    const prev = byType.get(a.roomTypeId);
    byType.set(a.roomTypeId, {
      from: prev && prev.from < a.from ? prev.from : a.from,
      to: prev && prev.to > a.to ? prev.to : a.to,
    });
  }
  const ctx = await getAiosellContext(organizationId).catch(() => null);
  if (!ctx) return;
  for (const [roomTypeId, range] of byType) {
    await pushInventoryForRange(organizationId, [roomTypeId], range.from, range.to, { ctx });
  }
}
