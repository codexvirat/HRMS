// @vitest-environment node
/**
 * Webhook processing against a real Postgres (same opt-in as
 * book-reservation.db.test.ts: skipped when no migrated DB is reachable).
 */
import 'dotenv/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import bookSample from './__fixtures__/book.sample.json';
import cancelSample from './__fixtures__/cancel.sample.json';
import modifySample from './__fixtures__/modify.sample.json';
import { aiosellReservationWebhookSchema } from './aiosell.schema';

async function databaseReachable(): Promise<boolean> {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  try {
    const { Client } = await import('pg');
    const client = new Client({ connectionString: url, connectionTimeoutMillis: 2000 });
    await client.connect();
    await client.query('SELECT 1 FROM channel_webhook_events LIMIT 1');
    await client.end();
    return true;
  } catch {
    return false;
  }
}

const canRun = await databaseReachable();
const parse = (payload: unknown) => aiosellReservationWebhookSchema.parse(payload);

describe.skipIf(!canRun)('Aiosell webhook processing (real database)', () => {
  type Db = (typeof import('@/core/infrastructure/db/prisma'))['prisma'];
  type Webhook = typeof import('./aiosell.webhook');
  let prisma: Db;
  let webhook: Webhook;
  let orgId: string;
  let deluxeId: string;
  let suiteId: string;
  const hotelCode = `TEST-${Date.now()}`;
  const webhookSecret = 's'.repeat(20) + Math.random().toString(36).slice(2).padEnd(24, 'x');

  beforeAll(async () => {
    ({ prisma } = await import('@/core/infrastructure/db/prisma'));
    webhook = await import('./aiosell.webhook');

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    orgId = (
      await prisma.organization.create({
        data: { name: `Aiosell test ${suffix}`, slug: `aiosell-test-${suffix}` },
      })
    ).id;
    deluxeId = (
      await prisma.roomType.create({
        data: {
          organizationId: orgId,
          name: 'Deluxe',
          baseRate: 3500,
          capacity: 2,
          cmRoomCode: 'DELUXE',
          ratePlans: {
            create: [
              { organizationId: orgId, code: 'EP', adjustment: 0 },
              { organizationId: orgId, code: 'CP', adjustment: 400 },
            ],
          },
        },
      })
    ).id;
    suiteId = (
      await prisma.roomType.create({
        data: {
          organizationId: orgId,
          name: 'Suite',
          baseRate: 9000,
          capacity: 2,
          cmRoomCode: 'SUITE',
        },
      })
    ).id;
    // Deluxe: 2 sellable rooms (+1 out of order). Suite: 1 room.
    await prisma.room.createMany({
      data: [
        { organizationId: orgId, roomTypeId: deluxeId, number: '101' },
        { organizationId: orgId, roomTypeId: deluxeId, number: '102' },
        { organizationId: orgId, roomTypeId: deluxeId, number: '103', status: 'OUT_OF_ORDER' },
        { organizationId: orgId, roomTypeId: suiteId, number: '201' },
      ],
    });
    await prisma.channelConnection.create({
      data: {
        organizationId: orgId,
        channel: 'AIOSELL',
        status: 'CONNECTED',
        credentials: {
          hotelCode,
          partnerSlug: 'hrms',
          baseUrl: 'https://x.test',
          username: 'u',
          password: 'p',
          webhookSecret,
        },
      },
    });
  });

  beforeEach(async () => {
    await prisma.reservation.deleteMany({ where: { organizationId: orgId } });
    await prisma.notification.deleteMany({ where: { organizationId: orgId } });
  });

  afterAll(async () => {
    if (!prisma || !orgId) return;
    await prisma.reservation.deleteMany({ where: { organizationId: orgId } });
    await prisma.customer.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
  });

  const deluxeFree = async () => {
    const { getRoomTypeAvailability } = await import('@/features/pms/data/availability');
    const nights = await getRoomTypeAvailability(
      prisma,
      orgId,
      deluxeId,
      new Date('2026-12-20'),
      new Date('2026-12-22'),
    );
    return nights.map((n) => n.available);
  };

  it('authenticates by URL secret + hotel code', async () => {
    expect(await webhook.findConnectionForWebhook(webhookSecret, hotelCode)).toMatchObject({
      organizationId: orgId,
    });
    expect(await webhook.findConnectionForWebhook('wrong-secret', hotelCode)).toBeNull();
    expect(await webhook.findConnectionForWebhook(webhookSecret, 'OTHER-HOTEL')).toBeNull();
  });

  it('enforces the Basic auth header only when verifyWebhookAuth is on', async () => {
    const good = `Basic ${Buffer.from('u:p').toString('base64')}`;
    const bad = `Basic ${Buffer.from('u:wrong').toString('base64')}`;
    // Off (default): header ignored.
    expect(await webhook.findConnectionForWebhook(webhookSecret, hotelCode, bad)).not.toBeNull();

    const conn = await prisma.channelConnection.findFirstOrThrow({
      where: { organizationId: orgId, channel: 'AIOSELL' },
    });
    await prisma.channelConnection.update({
      where: { id: conn.id },
      data: {
        credentials: { ...(conn.credentials as object), verifyWebhookAuth: true },
      },
    });
    try {
      expect(await webhook.findConnectionForWebhook(webhookSecret, hotelCode, good)).toMatchObject({
        organizationId: orgId,
      });
      expect(await webhook.findConnectionForWebhook(webhookSecret, hotelCode, bad)).toBeNull();
      expect(await webhook.findConnectionForWebhook(webhookSecret, hotelCode, null)).toBeNull();
    } finally {
      await prisma.channelConnection.update({
        where: { id: conn.id },
        data: { credentials: conn.credentials as object },
      });
    }
  });

  it('book creates an unassigned OTA reservation that blocks inventory', async () => {
    const outcome = await webhook.handleAiosellEvent(
      orgId,
      parse({ ...bookSample, hotelCode }),
      bookSample,
    );
    expect(outcome).toMatchObject({ success: true, message: 'Reservation Updated Successfully' });
    expect(outcome.affected).toHaveLength(1);

    const [reservation] = await prisma.reservation.findMany({ where: { organizationId: orgId } });
    expect(reservation).toMatchObject({
      source: 'OTA',
      roomId: null,
      roomTypeId: deluxeId,
      externalBookingId: 'MMT-0001',
      channelName: 'MakeMyTrip',
      payAtHotel: false,
      needsAttention: false,
      adults: 2,
    });
    expect(Number(reservation.rateSnapshot)).toBe(3600);
    expect(reservation.ratePlanCode).toBe('EP');
    expect(await deluxeFree()).toEqual([1, 1]);

    const event = await prisma.channelWebhookEvent.findFirst({
      where: { organizationId: orgId, externalId: 'MMT-0001' },
      orderBy: { receivedAt: 'desc' },
    });
    expect(event?.status).toBe('PROCESSED');
  });

  it('never stores OTA card data from the payload', async () => {
    const payload = { ...bookSample, bookingId: 'CARD-1', creditCard: { cardNumber: 'enc-123' } };
    await webhook.handleAiosellEvent(orgId, parse(payload), payload);
    const event = await prisma.channelWebhookEvent.findFirstOrThrow({
      where: { organizationId: orgId, externalId: 'CARD-1' },
    });
    expect(JSON.stringify(event.payload)).not.toContain('enc-123');
  });

  it('a duplicate book is idempotent', async () => {
    await webhook.processAiosellReservation(orgId, parse(bookSample));
    const second = await webhook.processAiosellReservation(orgId, parse(bookSample));
    expect(second).toMatchObject({ success: true, affected: [] });
    expect(await prisma.reservation.count({ where: { organizationId: orgId } })).toBe(1);
  });

  it('parallel duplicate deliveries still create one reservation', async () => {
    const results = await Promise.all([
      webhook.processAiosellReservation(orgId, parse(bookSample)),
      webhook.processAiosellReservation(orgId, parse(bookSample)),
    ]);
    expect(results.every((r) => r.success)).toBe(true);
    expect(await prisma.reservation.count({ where: { organizationId: orgId } })).toBe(1);
  });

  it('cancel of an unknown booking returns success', async () => {
    const outcome = await webhook.processAiosellReservation(
      orgId,
      parse({ ...cancelSample, bookingId: 'NOPE-404' }),
    );
    expect(outcome).toEqual({
      success: true,
      message: 'Reservation Cancelled Successfully',
      affected: [],
    });
  });

  it('cancel frees the inventory', async () => {
    await webhook.processAiosellReservation(orgId, parse(bookSample));
    const outcome = await webhook.processAiosellReservation(orgId, parse(cancelSample));
    expect(outcome.affected).toHaveLength(1);
    expect(await deluxeFree()).toEqual([2, 2]);
  });

  it('cancel after check-in flags the reservation instead of cancelling', async () => {
    await webhook.processAiosellReservation(orgId, parse(bookSample));
    await prisma.reservation.updateMany({
      where: { organizationId: orgId },
      data: { status: 'CHECKED_IN' },
    });
    await webhook.processAiosellReservation(orgId, parse(cancelSample));
    const reservation = await prisma.reservation.findFirstOrThrow({
      where: { organizationId: orgId },
    });
    expect(reservation.status).toBe('CHECKED_IN');
    expect(reservation.needsAttention).toBe(true);
  });

  it('overbooking is accepted but flagged, with an urgent notification', async () => {
    // Fill both sellable Deluxe rooms first.
    await webhook.processAiosellReservation(orgId, parse({ ...bookSample, bookingId: 'A-1' }));
    await webhook.processAiosellReservation(orgId, parse({ ...bookSample, bookingId: 'A-2' }));
    const outcome = await webhook.processAiosellReservation(
      orgId,
      parse({ ...bookSample, bookingId: 'A-3' }),
    );
    expect(outcome.success).toBe(true);

    const overbooked = await prisma.reservation.findFirstOrThrow({
      where: { organizationId: orgId, externalBookingId: 'A-3' },
    });
    expect(overbooked.needsAttention).toBe(true);
    expect(overbooked.attentionReason).toContain('Overbooked: no free Deluxe on 2026-12-20');
    expect(
      await prisma.notification.count({
        where: { organizationId: orgId, type: 'OTA_OVERBOOKED' },
      }),
    ).toBe(1);
    expect(
      await prisma.auditLog.count({
        where: { organizationId: orgId, action: 'ota.overbooked', entityId: overbooked.id },
      }),
    ).toBe(1);
  });

  it('an unmapped room code creates nothing, fails the event and notifies admins', async () => {
    const payload = { ...bookSample, bookingId: 'U-1', rooms: [{ roomCode: 'VILLA' }] };
    const outcome = await webhook.handleAiosellEvent(orgId, parse(payload), payload);
    expect(outcome.success).toBe(false);
    expect(outcome.message).toContain('VILLA');
    expect(await prisma.reservation.count({ where: { organizationId: orgId } })).toBe(0);
    const event = await prisma.channelWebhookEvent.findFirstOrThrow({
      where: { organizationId: orgId, externalId: 'U-1' },
    });
    expect(event.status).toBe('FAILED');
    expect(
      await prisma.notification.count({
        where: { organizationId: orgId, type: 'CHANNEL_UNMAPPED_ROOM' },
      }),
    ).toBe(1);
  });

  it('multi-room bookings create one row per room with #n ids', async () => {
    await webhook.processAiosellReservation(
      orgId,
      parse({
        ...bookSample,
        bookingId: 'M-1',
        rooms: [bookSample.rooms[0], { roomCode: 'SUITE', prices: [{ sellRate: 9000 }] }],
      }),
    );
    const rows = await prisma.reservation.findMany({
      where: { organizationId: orgId },
      orderBy: { externalBookingId: 'asc' },
    });
    expect(rows.map((r) => [r.externalBookingId, r.roomTypeId])).toEqual([
      ['M-1', deluxeId],
      ['M-1#2', suiteId],
    ]);
    expect(Number(rows[0].otaAmountAfterTax)).toBe(8064);
    expect(rows[1].otaAmountAfterTax).toBeNull();

    // Cancelling the booking cancels every room.
    await webhook.processAiosellReservation(orgId, parse({ ...cancelSample, bookingId: 'M-1' }));
    expect(
      await prisma.reservation.count({ where: { organizationId: orgId, status: 'CANCELLED' } }),
    ).toBe(2);
  });

  it('modify updates dates in place and reports old + new ranges', async () => {
    await webhook.processAiosellReservation(orgId, parse(bookSample));
    const outcome = await webhook.processAiosellReservation(orgId, parse(modifySample));
    expect(outcome).toMatchObject({ success: true, message: 'Reservation Modified Successfully' });

    const rows = await prisma.reservation.findMany({ where: { organizationId: orgId } });
    expect(rows).toHaveLength(1);
    expect(rows[0].checkOutDate.toISOString().slice(0, 10)).toBe('2026-12-23');
    expect(Number(rows[0].otaAmountAfterTax)).toBe(12096);
    expect(outcome.affected.map((a) => a.to.toISOString().slice(0, 10)).sort()).toEqual([
      '2026-12-22',
      '2026-12-23',
    ]);
  });

  it('modify of an unknown booking is handled as a book', async () => {
    const outcome = await webhook.processAiosellReservation(
      orgId,
      parse({ ...modifySample, bookingId: 'NEW-1' }),
    );
    expect(outcome.success).toBe(true);
    expect(
      await prisma.reservation.count({
        where: { organizationId: orgId, externalBookingId: 'NEW-1' },
      }),
    ).toBe(1);
  });
});
