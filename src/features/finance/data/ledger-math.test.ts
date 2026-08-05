import { describe, expect, it } from 'vitest';

import { computeRunningBalance, isDebitNormal } from './ledger-math';

describe('isDebitNormal', () => {
  it('treats ASSET and EXPENSE as debit-normal', () => {
    expect(isDebitNormal('ASSET')).toBe(true);
    expect(isDebitNormal('EXPENSE')).toBe(true);
  });

  it('treats LIABILITY, EQUITY, and INCOME as credit-normal', () => {
    expect(isDebitNormal('LIABILITY')).toBe(false);
    expect(isDebitNormal('EQUITY')).toBe(false);
    expect(isDebitNormal('INCOME')).toBe(false);
  });
});

describe('computeRunningBalance', () => {
  it('accumulates debits upward for a debit-normal (ASSET) account', () => {
    const result = computeRunningBalance(
      [
        { debit: 100, credit: 0 },
        { debit: 0, credit: 40 },
        { debit: 20, credit: 0 },
      ],
      'ASSET',
    );
    expect(result.map((r) => r.runningBalance)).toEqual([100, 60, 80]);
  });

  it('accumulates credits upward for a credit-normal (LIABILITY) account', () => {
    const result = computeRunningBalance(
      [
        { debit: 0, credit: 50 },
        { debit: 10, credit: 0 },
      ],
      'LIABILITY',
    );
    expect(result.map((r) => r.runningBalance)).toEqual([50, 40]);
  });

  it('starts from a supplied opening balance', () => {
    const result = computeRunningBalance([{ debit: 10, credit: 0 }], 'ASSET', 100);
    expect(result[0].runningBalance).toBe(110);
  });

  it('returns an empty array for no lines', () => {
    expect(computeRunningBalance([], 'ASSET')).toEqual([]);
  });

  it('preserves the original line alongside its balance', () => {
    const line = { debit: 5, credit: 0, extra: 'ref-1' };
    const result = computeRunningBalance([line], 'ASSET');
    expect(result[0].line).toBe(line);
  });
});
