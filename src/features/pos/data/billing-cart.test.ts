import { describe, expect, it } from 'vitest';

import { billSyncSchema } from '../schemas/bill.schema';
import {
  addLine,
  allocateSequence,
  buildBillPayload,
  buildLine,
  searchItems,
  setQuantity,
  validateSelection,
} from './billing-cart';
import type { SnapshotItem } from './billing-snapshot';

const paneer: SnapshotItem = {
  id: 'pbm',
  categoryId: 'mains',
  name: 'Paneer Butter Masala',
  shortCode: 'PBM',
  price: 280,
  gstRatePercent: 5,
  stationId: null,
  variants: [
    { id: 'half', name: 'Half', price: 180 },
    { id: 'full', name: 'Full', price: 280 },
  ],
  addonGroups: [
    {
      id: 'extras',
      name: 'Extras',
      minSelect: 0,
      maxSelect: 2,
      addons: [
        { id: 'butter', name: 'Extra butter', price: 30 },
        { id: 'cheese', name: 'Cheese', price: 40 },
        { id: 'cream', name: 'Cream', price: 20 },
      ],
    },
  ],
};
const lassi: SnapshotItem = {
  id: 'lassi',
  categoryId: 'drinks',
  name: 'Sweet Lassi',
  shortCode: 'LS',
  price: 80,
  gstRatePercent: 18,
  stationId: null,
  variants: [],
  addonGroups: [],
};
const pav: SnapshotItem = { ...lassi, id: 'pav', name: 'Pav Bhaji', shortCode: 'PB', price: 120 };

describe('validateSelection', () => {
  it('requires a variant when the item has variants and enforces max add-ons', () => {
    expect(validateSelection(paneer, null, [])).toBe('Choose a variant.');
    expect(validateSelection(paneer, 'full', ['butter', 'cheese'])).toBeNull();
    expect(validateSelection(paneer, 'full', ['butter', 'cheese', 'cream'])).toBe(
      'Choose at most 2 from Extras.',
    );
  });

  it('enforces a group minimum', () => {
    const strict = {
      ...paneer,
      addonGroups: [{ ...paneer.addonGroups[0], minSelect: 1 }],
    };
    expect(validateSelection(strict, 'half', [])).toBe('Choose at least 1 from Extras.');
  });
});

describe('cart', () => {
  it('prices a line from the variant plus add-ons and merges identical lines', () => {
    const line = buildLine(paneer, 'full', ['cheese', 'butter']);
    expect(line.unitPrice).toBe(350);
    expect(line.variantName).toBe('Full');
    let cart = addLine([], line);
    cart = addLine(cart, buildLine(paneer, 'full', ['butter', 'cheese'])); // same set, other order
    cart = addLine(cart, buildLine(paneer, 'half', []));
    expect(cart).toHaveLength(2);
    expect(cart[0].quantity).toBe(2);
  });

  it('changes quantity and removes a line at zero', () => {
    const cart = addLine([], buildLine(lassi, null, []));
    expect(setQuantity(cart, cart[0].key, 3)[0].quantity).toBe(3);
    expect(setQuantity(cart, cart[0].key, 0)).toEqual([]);
  });
});

describe('searchItems', () => {
  it('ranks exact short code, then prefix, then name matches', () => {
    const items = [lassi, paneer, pav];
    expect(searchItems(items, 'pb').map((i) => i.id)).toEqual(['pav', 'pbm']);
    expect(searchItems(items, 'lassi').map((i) => i.id)).toEqual(['lassi']);
    expect(searchItems(items, '  ')).toHaveLength(3);
  });
});

describe('allocateSequence', () => {
  it('continues locally, never below the server, and restarts in a new FY', () => {
    expect(allocateSequence(null, '26-27', null)).toEqual({ fyLabel: '26-27', seq: 1 });
    expect(
      allocateSequence({ fyLabel: '26-27', seq: 7 }, '26-27', { fyLabel: '26-27', seq: 3 }),
    ).toEqual({ fyLabel: '26-27', seq: 8 });
    // Wiped device: local storage empty, server has seen 41.
    expect(allocateSequence(null, '26-27', { fyLabel: '26-27', seq: 41 })).toEqual({
      fyLabel: '26-27',
      seq: 42,
    });
    expect(allocateSequence({ fyLabel: '26-27', seq: 900 }, '27-28', null)).toEqual({
      fyLabel: '27-28',
      seq: 1,
    });
  });
});

describe('buildBillPayload', () => {
  it('produces a payload the server schema accepts, with matching totals', () => {
    const cart = addLine(
      addLine([], buildLine(paneer, 'full', ['butter'])),
      buildLine(lassi, null, []),
    );
    const { payload, totals } = buildBillPayload({
      clientId: '7f1c0d4e-2b7a-4c1e-9a3b-0c2d3e4f5a6b',
      device: { id: 'dev1', code: 'C1' },
      sequence: { fyLabel: '26-27', seq: 12 },
      billedAt: new Date('2026-12-21T08:00:00Z'),
      cart,
      draft: {
        type: 'DINE_IN',
        tableLabel: 'T4',
        customerPhone: '',
        discount: { type: 'AMOUNT', value: 0 },
        paymentMethod: 'UPI',
      },
    });
    expect(billSyncSchema.safeParse(payload).success).toBe(true);
    expect(payload.billNumber).toBe('C1/26-27/00012');
    expect(payload.tableLabel).toBe('T4');
    expect(payload.discount).toBeNull();
    expect(payload.payments).toEqual([{ method: 'UPI', amount: totals.total }]);
    // 310 @5% + 80 @18% = 325.5 + 94.4 = 419.9 → 420
    expect(totals.total).toBe(420);
    expect(payload.totals.roundOff).toBe(0.1);
  });

  it('uses split payments when given', () => {
    const cart = addLine([], buildLine(lassi, null, []));
    const { payload } = buildBillPayload({
      clientId: '7f1c0d4e-2b7a-4c1e-9a3b-0c2d3e4f5a6b',
      device: { id: 'dev1', code: 'C1' },
      sequence: { fyLabel: '26-27', seq: 1 },
      billedAt: new Date(),
      cart,
      draft: {
        type: 'TAKEAWAY',
        discount: null,
        paymentMethod: 'CASH',
        payments: [
          { method: 'CASH', amount: 50 },
          { method: 'UPI', amount: 44.4 },
        ],
      },
    });
    expect(payload.payments).toEqual([
      { method: 'CASH', amount: 50 },
      { method: 'UPI', amount: 44.4 },
    ]);
  });
});
