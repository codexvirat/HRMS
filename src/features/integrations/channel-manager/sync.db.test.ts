// @vitest-environment node
/** Outbound sync against a real Postgres with a mocked Aiosell (fetch). Skipped without a DB. */
import 'dotenv/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

async function databaseReachable(): Promise<boolean> {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  try {
    const { Client } = await import('pg');
    const client = new Client({ connectionString: url, connectionTimeoutMillis: 2000 });
    await client.connect();
    await client.query('SELECT 1 FROM channel_sync_logs LIMIT 1');
    await client.end();
    return true;
  } catch {
    return false;
  }
}

const canRun = await databaseReachable();

describe.skipIf(!canRun)('channel-manager sync (real database)', () => {
  type Db = (typeof import('@/core/infrastructure/db/prisma'))['prisma'];
  let prisma: Db;
  let sync: typeof import('./sync');
  let orgId: string;
  let deluxeId: string;
  let guestId: string;

  // Far enough ahead that "never push the past" clamping doesn't interfere.
  const from = new Date(Date.UTC(new Date().getUTCFullYear() + 1, 0, 10));
  const to = new Date(Date.UTC(new Date().getUTCFullYear() + 1, 0, 12));

  beforeAll(async () => {
    ({ prisma } = await import('@/core/infrastructure/db/prisma'));
    sync = await import('./sync');
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    orgId = (
      await prisma.organization.create({
        data: { name: `Sync test ${suffix}`, slug: `sync-test-${suffix}` },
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
    await prisma.room.createMany({
      data: [
        { organizationId: orgId, roomTypeId: deluxeId, number: '101' },
        { organizationId: orgId, roomTypeId: deluxeId, number: '102' },
        { organizationId: orgId, roomTypeId: deluxeId, number: '103' },
      ],
    });
    guestId = (await prisma.guest.create({ data: { organizationId: orgId, name: 'G' } })).id;
    await prisma.channelConnection.create({
      data: {
        organizationId: orgId,
        channel: 'AIOSELL',
        status: 'CONNECTED',
        credentials: {
          hotelCode: 'SANDBOX-PMS',
          partnerSlug: 'hrms',
          baseUrl: 'https://aiosell.test',
          username: 'u',
          password: 'p',
          webhookSecret: 'x'.repeat(43),
        },
      },
    });
  });

  beforeEach(async () => {
    await prisma.channelSyncLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.notification.deleteMany({ where: { organizationId: orgId } });
    await prisma.reservation.deleteMany({ where: { organizationId: orgId } });
  });

  afterAll(async () => {
    if (!prisma || !orgId) return;
    await prisma.reservation.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
  });

  async function ctxWith(fetchImpl: typeof fetch) {
    const ctx = await sync.getAiosellContext(orgId, { fetchImpl });
    expect(ctx).not.toBeNull();
    return ctx!;
  }

  const okFetch = () =>
    vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));

  it('pushes the reduced count after an (unassigned) OTA booking and logs it', async () => {
    await prisma.reservation.create({
      data: {
        organizationId: orgId,
        guestId,
        roomTypeId: deluxeId,
        roomId: null,
        source: 'OTA',
        checkInDate: from,
        checkOutDate: to,
        rateSnapshot: 3500,
      },
    });
    const fetchMock = okFetch();
    const result = await sync.pushInventoryForRange(orgId, [deluxeId], from, to, {
      ctx: await ctxWith(fetchMock as unknown as typeof fetch),
    });
    expect(result?.success).toBe(true);

    const body = JSON.parse(
      (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string,
    );
    expect(body.updates).toEqual([
      {
        startDate: from.toISOString().slice(0, 10),
        endDate: new Date(to.getTime() - 86_400_000).toISOString().slice(0, 10),
        rooms: [{ roomCode: 'DELUXE', available: 2 }],
      },
    ]);
    const log = await prisma.channelSyncLog.findFirstOrThrow({ where: { organizationId: orgId } });
    expect(log).toMatchObject({ kind: 'INVENTORY', success: true, provider: 'AIOSELL' });
    expect(JSON.stringify(log.request)).not.toContain('x'.repeat(43));
  });

  it('pushes every rate plan: (override, else base rate) + its add-on', async () => {
    await prisma.rateOverride.create({
      data: { organizationId: orgId, roomTypeId: deluxeId, date: from, rate: 5000 },
    });
    const fetchMock = okFetch();
    await sync.pushRatesForRange(orgId, [deluxeId], from, to, {
      ctx: await ctxWith(fetchMock as unknown as typeof fetch),
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://aiosell.test/api/v2/cm/update-rates/hrms');
    const updates = JSON.parse(init.body as string).updates as {
      startDate: string;
      rates: { rateplanCode: string; rate: number }[];
    }[];
    const byPlanAndDate = updates
      .flatMap((u) => u.rates.map((r) => `${u.startDate} ${r.rateplanCode} ${r.rate}`))
      .sort();
    const d1 = from.toISOString().slice(0, 10);
    const d2 = new Date(from.getTime() + 86_400_000).toISOString().slice(0, 10);
    expect(byPlanAndDate).toEqual(
      [`${d1} CP 5400`, `${d1} EP 5000`, `${d2} CP 3900`, `${d2} EP 3500`].sort(),
    );
    await prisma.rateOverride.deleteMany({ where: { organizationId: orgId } });
  });

  it('is a no-op for unmapped room types and never throws on network failure', async () => {
    const unmapped = await prisma.roomType.create({
      data: { organizationId: orgId, name: `Unmapped ${Date.now()}`, baseRate: 1, capacity: 1 },
    });
    const fetchMock = okFetch();
    expect(
      await sync.pushInventoryForRange(orgId, [unmapped.id], from, to, {
        ctx: await ctxWith(fetchMock as unknown as typeof fetch),
      }),
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    await prisma.roomType.delete({ where: { id: unmapped.id } });

    const failing = vi.fn(async () => {
      throw new Error('ECONNREFUSED');
    });
    const result = await sync.pushInventoryForRange(orgId, [deluxeId], from, to, {
      ctx: await ctxWith(failing as unknown as typeof fetch),
    });
    expect(result?.success).toBe(false);
  });

  it('notifies once, on the 3rd consecutive failure', async () => {
    const failing = vi.fn(async () => new Response('{"message":"nope"}', { status: 400 }));
    const ctx = await ctxWith(failing as unknown as typeof fetch);
    const count = () =>
      prisma.notification.count({ where: { organizationId: orgId, type: 'CHANNEL_SYNC_FAILED' } });

    await sync.pushInventoryForRange(orgId, [deluxeId], from, to, { ctx });
    await sync.pushInventoryForRange(orgId, [deluxeId], from, to, { ctx });
    expect(await count()).toBe(0);
    await sync.pushInventoryForRange(orgId, [deluxeId], from, to, { ctx });
    expect(await count()).toBe(1);
    await sync.pushInventoryForRange(orgId, [deluxeId], from, to, { ctx });
    expect(await count()).toBe(1);
  });
});
