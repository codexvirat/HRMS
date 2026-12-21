// @vitest-environment node
/** Cancel / shift close / day-end report against a real Postgres. Skipped without a DB. */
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
    await client.query('SELECT 1 FROM pos_shift_closes LIMIT 1');
    await client.end();
    return true;
  } catch {
    return false;
  }
}

const canRun = await databaseReachable();

describe.skipIf(!canRun)('cancel bill, shift close, day-end report (real database)', () => {
  type Db = (typeof import('@/core/infrastructure/db/prisma'))['prisma'];
  let prisma: Db;
  let recordBill: (typeof import('./record-bill'))['recordBill'];
  let cancelModule: typeof import('./cancel-bill');
  let report: (typeof import('./day-end-report'))['getDayEndReport'];
  let orgId: string;
  let deviceId: string;
  let deviceCode: string;
  let chaiId: string;
  let milkId: string;
  let seq = 0;
  const manager = { name: 'Manager', role: 'manager' };

  beforeAll(async () => {
    ({ prisma } = await import('@/core/infrastructure/db/prisma'));
    ({ recordBill } = await import('./record-bill'));
    cancelModule = await import('./cancel-bill');
    ({ getDayEndReport: report } = await import('./day-end-report'));
    const { registerBillingDevice } = await import('./billing-snapshot');

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    orgId = (
      await prisma.organization.create({
        data: {
          name: `Cancel test ${suffix}`,
          slug: `cancel-test-${suffix}`,
          settings: { timezone: 'Asia/Kolkata' },
        },
      })
    ).id;
    const category = await prisma.posMenuCategory.create({
      data: { organizationId: orgId, name: 'Tea' },
    });
    chaiId = (
      await prisma.posMenuItem.create({
        data: { organizationId: orgId, categoryId: category.id, name: 'Chai', price: 20 },
      })
    ).id;
    // Recipe: 1 chai uses 0.1 L milk; 10 L in stock.
    const unit = await prisma.unitOfMeasure.create({
      data: { organizationId: orgId, name: 'Litre', symbol: 'L' },
    });
    const invCat = await prisma.inventoryCategory.create({
      data: { organizationId: orgId, name: 'Dairy' },
    });
    const warehouse = await prisma.warehouse.create({
      data: { organizationId: orgId, name: 'Main' },
    });
    milkId = (
      await prisma.inventoryItem.create({
        data: {
          organizationId: orgId,
          categoryId: invCat.id,
          unitId: unit.id,
          sku: 'MILK',
          name: 'Milk',
        },
      })
    ).id;
    await prisma.stockLevel.create({
      data: { itemId: milkId, warehouseId: warehouse.id, quantity: 10 },
    });
    await prisma.recipe.create({
      data: {
        organizationId: orgId,
        menuItemId: chaiId,
        ingredients: { create: [{ itemId: milkId, unitId: unit.id, quantity: 0.1 }] },
      },
    });
    const device = await registerBillingDevice(orgId, 'Counter 1');
    deviceId = device.id;
    deviceCode = device.code;
  });

  afterAll(async () => {
    if (!prisma || !orgId) return;
    await prisma.journalEntry.deleteMany({ where: { organizationId: orgId } });
    await prisma.stockLedgerEntry.deleteMany({ where: { organizationId: orgId } });
    await prisma.posOrder.deleteMany({ where: { organizationId: orgId } });
    await prisma.recipe.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
  });

  async function issue(
    quantity: number,
    billedAt = new Date().toISOString(),
    method = 'CASH' as const,
  ) {
    seq++;
    const lines = [
      { menuItemId: chaiId, quantity, unitPrice: 20, gstRatePercent: 5, name: 'Chai', addons: [] },
    ];
    const bill = computeBill(lines, null);
    const input = {
      clientId: randomUUID(),
      deviceId,
      billNumber: `${deviceCode}/26-27/${String(seq).padStart(5, '0')}`,
      billedAt,
      type: 'TAKEAWAY' as const,
      lines,
      payments: [{ method, amount: bill.total }],
      totals: {
        total: bill.total,
        taxAmount: bill.taxAmount,
        discountAmount: bill.discountAmount,
        roundOff: bill.roundOff,
      },
    };
    const result = await recordBill(orgId, input);
    if (!result.ok) throw new Error(result.error);
    return { ...input, orderId: result.orderId, total: bill.total };
  }

  const milkLevel = async () =>
    Number((await prisma.stockLevel.findFirstOrThrow({ where: { itemId: milkId } })).quantity);

  it('cancels a bill: keeps it as CANCELLED and reverses stock and the journal', async () => {
    const before = await milkLevel();
    const bill = await issue(5); // uses 0.5 L
    expect(await milkLevel()).toBeCloseTo(before - 0.5, 5);

    const result = await cancelModule.cancelBill(
      orgId,
      bill.clientId,
      { reason: 'Customer left', cancelledAt: new Date().toISOString() },
      manager,
    );
    expect(result).toMatchObject({ ok: true, duplicate: false });

    const order = await prisma.posOrder.findUniqueOrThrow({ where: { id: bill.orderId } });
    expect(order).toMatchObject({
      status: 'CANCELLED',
      cancelReason: 'Customer left',
      cancelledBy: 'Manager',
      billNumber: bill.billNumber,
    });
    expect(await milkLevel()).toBeCloseTo(before, 5);

    const entries = await prisma.journalEntry.findMany({
      where: { organizationId: orgId, sourceId: bill.orderId },
      include: { lines: true },
    });
    expect(entries.map((e) => e.sourceType).sort()).toEqual(['POS_CANCEL', 'POS_PAYMENT']);
    // The two entries cancel out account by account.
    const net = new Map<string, number>();
    for (const line of entries.flatMap((e) => e.lines)) {
      net.set(
        line.accountId,
        (net.get(line.accountId) ?? 0) + Number(line.debit) - Number(line.credit),
      );
    }
    expect([...net.values()].every((v) => Math.abs(v) < 0.001)).toBe(true);

    // Idempotent: no second reversal.
    expect(
      await cancelModule.cancelBill(
        orgId,
        bill.clientId,
        { reason: 'again', cancelledAt: new Date().toISOString() },
        manager,
      ),
    ).toMatchObject({ ok: true, duplicate: true });
    expect(await milkLevel()).toBeCloseTo(before, 5);
  });

  it('refuses staff, unknown bills, and bills inside a closed day-end', async () => {
    const bill = await issue(1);
    expect(
      await cancelModule.cancelBill(
        orgId,
        bill.clientId,
        { reason: 'nope', cancelledAt: new Date().toISOString() },
        { name: 'Staff', role: 'staff' },
      ),
    ).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect(
      await cancelModule.cancelBill(
        orgId,
        randomUUID(),
        { reason: 'nope', cancelledAt: new Date().toISOString() },
        manager,
      ),
    ).toMatchObject({ ok: false, code: 'NOT_FOUND' });

    const close = {
      clientId: randomUUID(),
      deviceId,
      openedAt: new Date(Date.now() - 3_600_000).toISOString(),
      closedAt: new Date(Date.now() + 1000).toISOString(),
      openingCash: 500,
      countedCash: 600,
      expectedCash: 605,
      variance: -5,
      billCount: 3,
      cancelledCount: 1,
      grossSales: 105,
      discountTotal: 0,
      taxTotal: 5,
      paymentsByMethod: { CASH: 105 },
      firstBillNumber: null,
      lastBillNumber: null,
    };
    expect(await cancelModule.recordShiftClose(orgId, close, manager)).toMatchObject({
      ok: true,
      duplicate: false,
    });
    expect(await cancelModule.recordShiftClose(orgId, close, manager)).toMatchObject({
      ok: true,
      duplicate: true,
    });
    expect(
      await cancelModule.cancelBill(
        orgId,
        bill.clientId,
        { reason: 'too late', cancelledAt: new Date().toISOString() },
        manager,
      ),
    ).toMatchObject({ ok: false, code: 'INVALID' });
  });

  it('day-end report totals the IST day per counter and lists cancellations and closes', async () => {
    const day = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const r = await report(orgId, day);
    // Bills today: 5 chai (cancelled) + 1 chai (active, 21.00 incl. GST)
    expect(r.total).toMatchObject({ billCount: 1, cancelledCount: 1, grossSales: 21, taxTotal: 1 });
    expect(r.groups.map((g) => g.key)).toEqual([deviceCode]);
    expect(r.cancelled).toHaveLength(1);
    expect(r.cancelled[0]).toMatchObject({ reason: 'Customer left', total: 105 });
    expect(r.closes).toHaveLength(1);
    expect(r.closes[0].variance).toBe(-5);

    // A bill billed on another IST day is not included.
    await issue(2, '2026-01-01T10:00:00+05:30');
    const again = await report(orgId, day);
    expect(again.total.billCount).toBe(1);
  });
});
