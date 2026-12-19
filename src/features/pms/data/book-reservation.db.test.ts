// @vitest-environment node
/**
 * Concurrency test against a real Postgres (advisory locks can't be faked).
 * Runs when DATABASE_URL points at a reachable, migrated database (e.g. the
 * docker-compose one); skipped otherwise so a DB-less `npm test` stays green.
 */
import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

async function databaseReachable(): Promise<boolean> {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  try {
    const { Client } = await import('pg');
    const client = new Client({ connectionString: url, connectionTimeoutMillis: 2000 });
    await client.connect();
    await client.query('SELECT 1 FROM reservations LIMIT 1');
    await client.end();
    return true;
  } catch {
    return false;
  }
}

const canRun = await databaseReachable();

describe.skipIf(!canRun)('bookReservation (real database)', () => {
  type Prisma = (typeof import('@/core/infrastructure/db/prisma'))['prisma'];
  let prisma: Prisma;
  let bookReservation: (typeof import('./book-reservation'))['bookReservation'];
  let orgId: string;
  let roomTypeId: string;
  let roomId: string;
  let guestId: string;

  const checkInDate = new Date('2030-01-10T00:00:00.000Z');
  const checkOutDate = new Date('2030-01-12T00:00:00.000Z');

  beforeAll(async () => {
    ({ prisma } = await import('@/core/infrastructure/db/prisma'));
    ({ bookReservation } = await import('./book-reservation'));

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const org = await prisma.organization.create({
      data: { name: `Lock test ${suffix}`, slug: `lock-test-${suffix}` },
    });
    orgId = org.id;
    const roomType = await prisma.roomType.create({
      data: { organizationId: orgId, name: 'Deluxe', baseRate: 3500, capacity: 2 },
    });
    roomTypeId = roomType.id;
    const room = await prisma.room.create({
      data: { organizationId: orgId, roomTypeId, number: '101' },
    });
    roomId = room.id;
    const guest = await prisma.guest.create({
      data: { organizationId: orgId, name: 'Test Guest' },
    });
    guestId = guest.id;
  });

  afterAll(async () => {
    if (!prisma || !orgId) return;
    await prisma.reservation.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
  });

  const input = (overrides: Partial<Parameters<typeof bookReservation>[0]> = {}) => ({
    organizationId: orgId,
    guestId,
    roomTypeId,
    roomId: 'auto' as const,
    checkInDate,
    checkOutDate,
    adults: 1,
    children: 0,
    rateSnapshot: 3500,
    ...overrides,
  });

  it('lets exactly one of two parallel bookings take the last free room', async () => {
    const results = await Promise.all([
      bookReservation(input({ roomId })),
      bookReservation(input({ roomId })),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toHaveLength(1);

    const count = await prisma.reservation.count({ where: { organizationId: orgId } });
    expect(count).toBe(1);
  });

  it('lets exactly one of five parallel "auto" bookings through', async () => {
    await prisma.reservation.deleteMany({ where: { organizationId: orgId } });
    const results = await Promise.all(Array.from({ length: 5 }, () => bookReservation(input())));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it('treats an unassigned reservation as holding inventory', async () => {
    await prisma.reservation.deleteMany({ where: { organizationId: orgId } });
    await prisma.reservation.create({
      data: {
        organizationId: orgId,
        guestId,
        roomTypeId,
        roomId: null,
        checkInDate,
        checkOutDate,
        rateSnapshot: 3500,
      },
    });

    const result = await bookReservation(input({ roomId }));
    expect(result).toMatchObject({ ok: false, reason: 'SOLD_OUT' });
  });
});
