import { describe, expect, it } from 'vitest';

import { computeOrderTotals } from './order-totals';

describe('computeOrderTotals', () => {
  it('sums item lines and applies discount, tip, and tax', () => {
    const totals = computeOrderTotals({
      items: [
        { quantity: 2, unitPrice: '8' },
        { quantity: 1, unitPrice: '5' },
      ],
      discountAmount: '3',
      tipAmount: '2',
      taxAmount: '1',
      payments: [],
    });

    expect(totals.subtotal).toBe(21);
    expect(totals.total).toBe(21 - 3 + 2 + 1);
    expect(totals.paid).toBe(0);
    expect(totals.balance).toBe(totals.total);
  });

  it('never lets discount push the total below zero before tip/tax', () => {
    const totals = computeOrderTotals({
      items: [{ quantity: 1, unitPrice: '5' }],
      discountAmount: '100',
      tipAmount: '0',
      taxAmount: '0',
      payments: [],
    });

    expect(totals.total).toBe(0);
  });

  it('tracks balance across split payments', () => {
    const totals = computeOrderTotals({
      items: [{ quantity: 1, unitPrice: '20' }],
      discountAmount: '0',
      tipAmount: '0',
      taxAmount: '0',
      payments: [{ amount: '5' }, { amount: '5' }],
    });

    expect(totals.total).toBe(20);
    expect(totals.paid).toBe(10);
    expect(totals.balance).toBe(10);
  });
});
