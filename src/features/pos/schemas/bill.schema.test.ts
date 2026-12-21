import { describe, expect, it } from 'vitest';

import { billSyncSchema } from './bill.schema';

const valid = {
  clientId: '7f1c0d4e-2b7a-4c1e-9a3b-0c2d3e4f5a6b',
  deviceId: 'dev1',
  billNumber: 'C1/26-27/00001',
  billedAt: '2026-12-20T13:30:00.000+05:30',
  type: 'TAKEAWAY',
  lines: [{ menuItemId: 'm1', quantity: 1, unitPrice: 100, gstRatePercent: 5, name: 'Tea' }],
  payments: [{ method: 'UPI', amount: 105 }],
  totals: { total: 105, taxAmount: 5, discountAmount: 0, roundOff: 0 },
};

describe('billSyncSchema', () => {
  it('accepts a minimal bill and defaults add-ons to []', () => {
    const parsed = billSyncSchema.parse(valid);
    expect(parsed.lines[0].addons).toEqual([]);
  });

  it('accepts an empty phone and rejects a junk one', () => {
    expect(billSyncSchema.safeParse({ ...valid, customerPhone: '' }).success).toBe(true);
    expect(billSyncSchema.safeParse({ ...valid, customerPhone: 'call me' }).success).toBe(false);
  });

  it.each([
    ['no lines', { lines: [] }],
    ['no payments', { payments: [] }],
    ['non-uuid clientId', { clientId: 'abc' }],
    ['zero quantity', { lines: [{ ...valid.lines[0], quantity: 0 }] }],
    ['GST above 28%', { lines: [{ ...valid.lines[0], gstRatePercent: 40 }] }],
    ['bill number over 16 chars', { billNumber: 'C1/26-27/0000000001' }],
    ['round off beyond a rupee', { totals: { ...valid.totals, roundOff: 3 } }],
  ])('rejects %s', (_label, patch) => {
    expect(billSyncSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});
