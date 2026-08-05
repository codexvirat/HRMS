import { describe, expect, it } from 'vitest';

import { assertBalanced, splitTaxProportional, UnbalancedJournalEntryError } from './journal-math';

describe('assertBalanced', () => {
  it('accepts a balanced two-line entry', () => {
    expect(() =>
      assertBalanced([
        { accountId: 'acc_cash', debit: 100, credit: 0 },
        { accountId: 'acc_revenue', debit: 0, credit: 100 },
      ]),
    ).not.toThrow();
  });

  it('accepts a balanced entry with more than two lines', () => {
    expect(() =>
      assertBalanced([
        { accountId: 'acc_cash', debit: 118, credit: 0 },
        { accountId: 'acc_revenue', debit: 0, credit: 100 },
        { accountId: 'acc_tax_payable', debit: 0, credit: 18 },
      ]),
    ).not.toThrow();
  });

  it('tolerates sub-cent floating point drift', () => {
    expect(() =>
      assertBalanced([
        { accountId: 'acc_cash', debit: 100.005, credit: 0 },
        { accountId: 'acc_revenue', debit: 0, credit: 100 },
      ]),
    ).not.toThrow();
  });

  it('rejects an unbalanced entry', () => {
    expect(() =>
      assertBalanced([
        { accountId: 'acc_cash', debit: 100, credit: 0 },
        { accountId: 'acc_revenue', debit: 0, credit: 90 },
      ]),
    ).toThrow(UnbalancedJournalEntryError);
  });

  it('rejects an entry with fewer than two lines', () => {
    expect(() => assertBalanced([{ accountId: 'acc_cash', debit: 100, credit: 0 }])).toThrow();
  });

  it('rejects an empty entry', () => {
    expect(() => assertBalanced([])).toThrow();
  });
});

describe('splitTaxProportional', () => {
  it('splits proportionally to the tax ratio of the grand total', () => {
    const result = splitTaxProportional(59, 18, 118);
    expect(result.taxShare).toBe(9);
    expect(result.revenueShare).toBe(50);
    expect(result.revenueShare + result.taxShare).toBe(59);
  });

  it('returns the full amount as revenue when there is no tax', () => {
    const result = splitTaxProportional(100, 0, 100);
    expect(result).toEqual({ revenueShare: 100, taxShare: 0 });
  });

  it('returns the full amount as revenue when the grand total is zero', () => {
    const result = splitTaxProportional(50, 0, 0);
    expect(result).toEqual({ revenueShare: 50, taxShare: 0 });
  });

  it('always reconciles exactly to the input amount, absorbing rounding in the revenue share', () => {
    const result = splitTaxProportional(33.33, 10, 110);
    expect(result.revenueShare + result.taxShare).toBe(33.33);
  });

  it('handles a full payment matching the grand total', () => {
    const result = splitTaxProportional(118, 18, 118);
    expect(result).toEqual({ revenueShare: 100, taxShare: 18 });
  });
});
