// @vitest-environment node
/** Running-order sync and KOT tickets against a real Postgres. Skipped without a DB. */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

async function databaseReachable(): Promise<boolean> {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  try {
    const { Client } = await import('pg');
    const client = new Client({ connectionString: url, connectionTimeoutMillis: 2000 });
    await client.connect();
    await client.query('SELECT 1 FROM pos_running_orders LIMIT 1');
    await client.end();
    return true;
  } catch {
    return false;
  }
}

const canRun = await databaseReachable();

describe.skipIf(!canRun)('running orders + KOTs (real database)', () => {
  type Db = (typeof import('@/core/infrastructure/db/prisma'))['prisma'];
  let prisma: Db;
  let mod: typeof import('./running-orders');
  let orgId: string;

  beforeAll(async () => {
    ({ prisma } = await import('@/core/infrastructure/db/prisma'));
    mod = await import('./running-orders');
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    orgId = (
      await prisma.organization.create({
        data: { name: `Running test ${suffix}`, slug: `running-test-${suffix}` },
      })
    ).id;
  });

  afterAll(async () => {
    if (prisma && orgId) await prisma.organization.delete({ where: { id: orgId } });
  });

  const order = (clientId: string, at: string, overrides: Record<string, unknown> = {}) => ({
    clientId,
    label: 'Table T4',
    orderType: 'DINE_IN' as const,
    tableLabel: 'T4',
    status: 'OPEN' as const,
    clientUpdatedAt: at,
    data: {
      cart: [{ key: 'a', quantity: 1 }],
      sent: {},
      customerName: '',
      customerPhone: '',
      createdAt: at,
    },
    ...overrides,
  });

  it('newest edit wins; a late older edit is ignored', async () => {
    const id = randomUUID();
    await mod.pushRunningOrders(orgId, [order(id, '2026-12-21T10:00:00Z')]);
    await mod.pushRunningOrders(orgId, [
      order(id, '2026-12-21T10:05:00Z', {
        data: {
          cart: [{ key: 'a', quantity: 3 }],
          sent: {},
          customerName: '',
          customerPhone: '',
          createdAt: 'x',
        },
      }),
    ]);
    const late = await mod.pushRunningOrders(orgId, [order(id, '2026-12-21T10:01:00Z')]);
    expect(late).toEqual({ applied: 0, ignored: 1 });
    const open = await mod.listOpenRunningOrders(orgId);
    const mine = open.find((o) => o.clientId === id)!;
    expect((mine.data as { cart: { quantity: number }[] }).cart[0].quantity).toBe(3);
  });

  it('a settled order disappears from the floor and is never reopened', async () => {
    const id = randomUUID();
    await mod.pushRunningOrders(orgId, [order(id, '2026-12-21T11:00:00Z')]);
    await mod.pushRunningOrders(orgId, [order(id, '2026-12-21T11:10:00Z', { status: 'SETTLED' })]);
    expect((await mod.listOpenRunningOrders(orgId)).some((o) => o.clientId === id)).toBe(false);
    // Another counter that was offline pushes an even newer OPEN copy: still closed.
    const reopen = await mod.pushRunningOrders(orgId, [order(id, '2026-12-21T11:20:00Z')]);
    expect(reopen.ignored).toBe(1);
    expect((await mod.listOpenRunningOrders(orgId)).some((o) => o.clientId === id)).toBe(false);
  });

  it('KOTs are stored once and shown until served; stale ones arrive as served', async () => {
    const kot = {
      clientId: randomUUID(),
      kotNumber: 3,
      stationName: 'Kitchen',
      orderLabel: 'Table T4',
      orderType: 'DINE_IN' as const,
      tableLabel: 'T4',
      sentAt: new Date().toISOString(),
      items: [
        { name: 'Paneer Tikka', variantName: null, addons: [], quantity: 2 },
        { name: 'Butter Naan', variantName: null, addons: [], quantity: -1 },
      ],
    };
    const stale = { ...kot, clientId: randomUUID(), sentAt: '2026-01-01T10:00:00Z' };
    expect(await mod.recordKots(orgId, [kot, stale])).toEqual({ created: 2 });
    expect(await mod.recordKots(orgId, [kot])).toEqual({ created: 0 });
    const tickets = await mod.getKitchenTickets(orgId);
    expect(tickets).toHaveLength(1);
    expect(tickets[0]).toMatchObject({ kotNumber: 3, stationName: 'Kitchen', status: 'PENDING' });
    expect(tickets[0].items[1].quantity).toBe(-1);
  });
});
