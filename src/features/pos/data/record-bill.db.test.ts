// @vitest-environment node
/** Bill sync against a real Postgres. Skipped when no migrated DB is reachable. */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { computeBill } from './bill-math';

async function databaseReachable(): Promise<boolean> {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  try {
    const { Client } = await import('pg');
    const client = new Client({ connectionString: url, connectionTimeoutMillis: 2000 });
    await client.connect();
    await client.query('SELECT 1 FROM pos_billing_devices LIMIT 1');
    await client.end();
    return true;
  } catch {
    return false;
  }
}

const canRun = await databaseReachable();

describe.skipIf(!canRun)('recordBill + billing snapshot (real database)', () => {
  type Db = (typeof import('@/core/infrastructure/db/prisma'))['prisma'];
  let prisma: Db;
  let recordBill: (typeof import('./record-bill'))['recordBill'];
  let snapshotModule: typeof import('./billing-snapshot');
  let orgId: string;
  let deviceId: string;
  let deviceCode: string;
  let paneerId: string;
  let lassiId: string;

  beforeAll(async () => {
    ({ prisma } = await import('@/core/infrastructure/db/prisma'));
    ({ recordBill } = await import('./record-bill'));
    snapshotModule = await import('./billing-snapshot');
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    orgId = (
      await prisma.organization.create({
        data: {
          name: `Billing test ${suffix}`,
          slug: `billing-test-${suffix}`,
          settings: { defaultGstRatePercent: 5, gstin: '27ABCDE1234F1Z5' },
        },
      })
    ).id;
    const category = await prisma.posMenuCategory.create({
      data: { organizationId: orgId, name: 'Mains' },
    });
    const paneer = await prisma.posMenuItem.create({
      data: {
        organizationId: orgId,
        categoryId: category.id,
        name: 'Paneer Butter Masala',
        price: 280,
        shortCode: 'PBM',
        variants: {
          create: [
            { organizationId: orgId, name: 'Half', price: 180, sortOrder: 0 },
            { organizationId: orgId, name: 'Full', price: 280, sortOrder: 1 },
          ],
        },
      },
    });
    paneerId = paneer.id;
    lassiId = (
      await prisma.posMenuItem.create({
        data: {
          organizationId: orgId,
          categoryId: category.id,
          name: 'Lassi',
          price: 80,
          gstRatePercent: 18,
        },
      })
    ).id;
    const group = await prisma.posAddonGroup.create({
      data: {
        organizationId: orgId,
        name: 'Extras',
        maxSelect: 2,
        addons: { create: [{ organizationId: orgId, name: 'Extra butter', price: 30 }] },
      },
    });
    await prisma.posMenuItemAddonGroup.create({
      data: { menuItemId: paneerId, groupId: group.id },
    });
    const device = await snapshotModule.registerBillingDevice(orgId, 'Counter 1');
    deviceId = device.id;
    deviceCode = device.code;
  });

  afterAll(async () => {
    if (!prisma || !orgId) return;
    await prisma.journalEntry.deleteMany({ where: { organizationId: orgId } });
    await prisma.posOrder.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
  });

  function makeBill(sequence: number, overrides: Record<string, unknown> = {}) {
    const lines = [
      {
        menuItemId: paneerId,
        quantity: 2,
        unitPrice: 310, // Full 280 + Extra butter 30
        gstRatePercent: 5,
        name: 'Paneer Butter Masala',
        variantName: 'Full',
        addons: [{ name: 'Extra butter', price: 30 }],
      },
      {
        menuItemId: lassiId,
        quantity: 1,
        unitPrice: 80,
        gstRatePercent: 18,
        name: 'Lassi',
        addons: [],
      },
    ];
    const discount = { type: 'PERCENT' as const, value: 10 };
    const bill = computeBill(lines, discount);
    return {
      clientId: randomUUID(),
      deviceId,
      billNumber: `${deviceCode}/26-27/${String(sequence).padStart(5, '0')}`,
      billedAt: '2026-12-20T13:30:00.000+05:30',
      type: 'TAKEAWAY' as const,
      customerName: null,
      customerPhone: null,
      discount,
      lines,
      payments: [{ method: 'CASH' as const, amount: bill.total }],
      totals: {
        total: bill.total,
        taxAmount: bill.taxAmount,
        discountAmount: bill.discountAmount,
        roundOff: bill.roundOff,
      },
      ...overrides,
    };
  }

  it('snapshot resolves GST (item rate, else org default) with variants and add-ons', async () => {
    const snap = await snapshotModule.getBillingSnapshot(orgId, deviceId);
    const paneer = snap.items.find((i) => i.id === paneerId)!;
    expect(paneer).toMatchObject({ shortCode: 'PBM', gstRatePercent: 5, price: 280 });
    expect(paneer.variants.map((v) => v.name)).toEqual(['Half', 'Full']);
    expect(paneer.addonGroups[0]).toMatchObject({ name: 'Extras', maxSelect: 2 });
    expect(snap.items.find((i) => i.id === lassiId)!.gstRatePercent).toBe(18);
    expect(snap.organization.gstin).toBe('27ABCDE1234F1Z5');
    expect(snap.device).toMatchObject({ code: deviceCode, lastSequence: 0 });
  });

  it('records a paid bill with snapshots, tax and round off; journal dated billedAt', async () => {
    const input = makeBill(1);
    const result = await recordBill(orgId, input);
    expect(result).toMatchObject({ ok: true, duplicate: false });
    if (!result.ok) return;

    const order = await prisma.posOrder.findUniqueOrThrow({
      where: { id: result.orderId },
      include: { items: true, payments: true },
    });
    expect(order).toMatchObject({ status: 'PAID', billNumber: input.billNumber, deviceId });
    expect(Number(order.taxAmount)).toBe(input.totals.taxAmount);
    expect(Number(order.roundOff)).toBe(input.totals.roundOff);
    expect(order.items.every((i) => i.status === 'SERVED')).toBe(true);
    const paneerLine = order.items.find((i) => i.menuItemId === paneerId)!;
    expect(paneerLine.variantName).toBe('Full');
    expect(paneerLine.addons).toEqual([{ name: 'Extra butter', price: 30 }]);

    const journal = await prisma.journalEntry.findFirstOrThrow({
      where: { organizationId: orgId, sourceId: result.orderId },
    });
    expect(journal.entryDate.toISOString().slice(0, 10)).toBe('2026-12-20');
  });

  it('is idempotent on clientId (re-sync returns the same order)', async () => {
    const input = makeBill(2);
    const first = await recordBill(orgId, input);
    const again = await recordBill(orgId, input);
    expect(again).toMatchObject({ ok: true, duplicate: true });
    expect(first.ok && again.ok && first.orderId === again.orderId).toBe(true);
    const parallel = makeBill(3);
    const results = await Promise.all([recordBill(orgId, parallel), recordBill(orgId, parallel)]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(
      await prisma.posOrder.count({
        where: { organizationId: orgId, clientId: parallel.clientId },
      }),
    ).toBe(1);
  });

  it('rejects tampered totals, a payment mismatch and another device series', async () => {
    const tampered = makeBill(4);
    tampered.totals = { ...tampered.totals, total: tampered.totals.total - 50 };
    expect(await recordBill(orgId, tampered)).toMatchObject({ ok: false, code: 'INVALID' });

    const underpaid = makeBill(4);
    underpaid.payments = [{ method: 'CASH', amount: 1 }];
    expect(await recordBill(orgId, underpaid)).toMatchObject({ ok: false, code: 'INVALID' });

    expect(await recordBill(orgId, makeBill(4, { billNumber: 'C99/26-27/00004' }))).toMatchObject({
      ok: false,
      code: 'INVALID',
    });
  });

  it('reports a bill number reused by a different bill as a conflict', async () => {
    await recordBill(orgId, makeBill(10));
    expect(await recordBill(orgId, makeBill(10))).toMatchObject({ ok: false, code: 'CONFLICT' });
  });

  it('snapshot returns the highest synced sequence so a wiped device resumes its series', async () => {
    const snap = await snapshotModule.getBillingSnapshot(orgId, deviceId);
    // Snapshot uses the current FY; our bills are dated 26-27.
    if (snap.device?.fyLabel === '26-27') {
      expect(snap.device.lastSequence).toBe(10);
    } else {
      expect(snap.device?.lastSequence).toBe(0);
    }
  });
});
