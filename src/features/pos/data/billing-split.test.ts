import { describe, expect, it } from 'vitest';

import { computeBill } from './bill-math';
import type { CartLine } from './billing-cart';
import {
  initialAllocation,
  normalizePayments,
  remainingToPay,
  splitCart,
  splitDiscount,
  summarizeShift,
  validatePayments,
  validateSplit,
  type ShiftBill,
} from './billing-split';

const line = (name: string, quantity: number, unitPrice: number, gst = 5): CartLine => ({
  key: name,
  menuItemId: name,
  name,
  variantId: null,
  variantName: null,
  addons: [],
  quantity,
  unitPrice,
  gstRatePercent: gst,
});

describe('split payment', () => {
  it('validates that payments exactly cover the total', () => {
    expect(
      validatePayments(
        [
          { method: 'CASH', amount: 300 },
          { method: 'UPI', amount: 120 },
        ],
        420,
      ),
    ).toBeNull();
    expect(validatePayments([{ method: 'CASH', amount: 300 }], 420)).toBe(
      '₹120.00 still to be paid.',
    );
    expect(validatePayments([{ method: 'CASH', amount: 500 }], 420)).toBe(
      'Payments exceed the total by ₹80.00.',
    );
    expect(validatePayments([], 420)).toBe('Enter at least one payment.');
  });

  it('merges same-method rows, drops zeros, and computes the remainder', () => {
    expect(
      normalizePayments([
        { method: 'CASH', amount: 100 },
        { method: 'UPI', amount: 0 },
        { method: 'CASH', amount: 50.5 },
      ]),
    ).toEqual([{ method: 'CASH', amount: 150.5 }]);
    expect(remainingToPay([{ method: 'CASH', amount: 300 }], 420)).toBe(120);
    expect(remainingToPay([{ method: 'CASH', amount: 500 }], 420)).toBe(0);
  });
});

describe('split bill by items', () => {
  const cart = [line('Chai', 4, 20), line('Samosa', 2, 30), line('Lassi', 1, 80, 18)];

  it('starts with everything on bill 1 and requires every unit and every bill', () => {
    const alloc = initialAllocation(cart, 2);
    expect(alloc).toEqual([
      [4, 0],
      [2, 0],
      [1, 0],
    ]);
    expect(validateSplit(cart, alloc)).toBe('Bill 2 has no items.');
    expect(
      validateSplit(cart, [
        [2, 1],
        [2, 0],
        [0, 1],
      ]),
    ).toBe('Chai: 3 of 4 assigned.');
    expect(validateSplit(cart, [[4], [2], [1]])).toBe('Split into at least 2 bills.');
  });

  it('splits quantities of one line across bills', () => {
    const alloc = [
      [2, 2],
      [2, 0],
      [0, 1],
    ];
    expect(validateSplit(cart, alloc)).toBeNull();
    const [a, b] = splitCart(cart, alloc);
    expect(a.map((l) => [l.name, l.quantity])).toEqual([
      ['Chai', 2],
      ['Samosa', 2],
    ]);
    expect(b.map((l) => [l.name, l.quantity])).toEqual([
      ['Chai', 2],
      ['Lassi', 1],
    ]);
    // Split bills add up to the original (before per-bill rounding).
    const whole = computeBill(cart, null, { roundToRupee: false });
    const parts = [a, b].map((c) => computeBill(c, null, { roundToRupee: false }));
    expect(parts[0].total + parts[1].total).toBeCloseTo(whole.total, 2);
  });

  it('shares a ₹ discount by subtotal and keeps a % discount per bill', () => {
    expect(splitDiscount({ type: 'AMOUNT', value: 10 }, [100, 200])).toEqual([
      { type: 'AMOUNT', value: 3.33 },
      { type: 'AMOUNT', value: 6.67 },
    ]);
    expect(splitDiscount({ type: 'PERCENT', value: 10 }, [100, 200])).toEqual([
      { type: 'PERCENT', value: 10 },
      { type: 'PERCENT', value: 10 },
    ]);
    expect(splitDiscount(null, [1, 2])).toEqual([null, null]);
  });
});

describe('summarizeShift', () => {
  const bills: ShiftBill[] = [
    {
      billNumber: 'C1/26-27/00002',
      billedAt: '2026-12-21T10:00:00Z',
      total: 420,
      taxAmount: 20,
      discountAmount: 0,
      payments: [
        { method: 'CASH', amount: 300 },
        { method: 'UPI', amount: 120 },
      ],
      cancelled: false,
    },
    {
      billNumber: 'C1/26-27/00001',
      billedAt: '2026-12-21T09:00:00Z',
      total: 105,
      taxAmount: 5,
      discountAmount: 10,
      payments: [{ method: 'CASH', amount: 105 }],
      cancelled: false,
    },
    {
      billNumber: 'C1/26-27/00003',
      billedAt: '2026-12-21T11:00:00Z',
      total: 999,
      taxAmount: 47,
      discountAmount: 0,
      payments: [{ method: 'CASH', amount: 999 }],
      cancelled: true,
    },
  ];

  it('totals active bills, counts cancelled ones, and computes expected cash and variance', () => {
    const s = summarizeShift(bills, 500, 890);
    expect(s).toMatchObject({
      billCount: 2,
      cancelledCount: 1,
      grossSales: 525,
      taxTotal: 25,
      netSales: 500,
      discountTotal: 10,
      paymentsByMethod: { CASH: 405, UPI: 120 },
      cashSales: 405,
      expectedCash: 905, // 500 float + 405 cash
      countedCash: 890,
      variance: -15,
      firstBillNumber: 'C1/26-27/00001',
      lastBillNumber: 'C1/26-27/00003',
    });
  });

  it('works for an empty shift and without a count', () => {
    const s = summarizeShift([], 1000, null);
    expect(s).toMatchObject({
      billCount: 0,
      expectedCash: 1000,
      variance: null,
      firstBillNumber: null,
    });
  });
});
