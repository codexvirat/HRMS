import { describe, expect, it } from 'vitest';

import { aggregateGst, aggregateProfitAndLoss } from './report-math';

describe('aggregateProfitAndLoss', () => {
  it('nets income accounts as credit-minus-debit', () => {
    const result = aggregateProfitAndLoss([
      { accountId: 'acc_room_revenue', accountType: 'INCOME', debit: 0, credit: 500 },
      { accountId: 'acc_room_revenue', accountType: 'INCOME', debit: 0, credit: 300 },
    ]);
    expect(result.totalIncome).toBe(800);
    expect(result.income).toEqual([{ accountId: 'acc_room_revenue', amount: 800 }]);
  });

  it('nets expense accounts as debit-minus-credit', () => {
    const result = aggregateProfitAndLoss([
      { accountId: 'acc_expense', accountType: 'EXPENSE', debit: 200, credit: 0 },
    ]);
    expect(result.totalExpense).toBe(200);
  });

  it('ignores balance-sheet accounts (ASSET/LIABILITY/EQUITY)', () => {
    const result = aggregateProfitAndLoss([
      { accountId: 'acc_cash', accountType: 'ASSET', debit: 1000, credit: 0 },
      { accountId: 'acc_tax_payable', accountType: 'LIABILITY', debit: 0, credit: 100 },
    ]);
    expect(result.totalIncome).toBe(0);
    expect(result.totalExpense).toBe(0);
    expect(result.income).toEqual([]);
    expect(result.expense).toEqual([]);
  });

  it('computes net profit as income minus expense', () => {
    const result = aggregateProfitAndLoss([
      { accountId: 'acc_revenue', accountType: 'INCOME', debit: 0, credit: 1000 },
      { accountId: 'acc_expense', accountType: 'EXPENSE', debit: 400, credit: 0 },
    ]);
    expect(result.netProfit).toBe(600);
  });

  it('returns all zeros for no lines', () => {
    const result = aggregateProfitAndLoss([]);
    expect(result).toEqual({
      income: [],
      expense: [],
      totalIncome: 0,
      totalExpense: 0,
      netProfit: 0,
    });
  });
});

describe('aggregateGst', () => {
  it('computes output tax, input tax, and net payable', () => {
    const result = aggregateGst(
      [
        { accountCode: '2100', debit: 0, credit: 180 },
        { accountCode: '1200', debit: 50, credit: 0 },
        { accountCode: '1000', debit: 1000, credit: 0 },
      ],
      '2100',
      '1200',
    );
    expect(result.outputTax).toBe(180);
    expect(result.inputTax).toBe(50);
    expect(result.netPayable).toBe(130);
  });

  it('returns zeros when neither tax account has activity', () => {
    const result = aggregateGst([{ accountCode: '1000', debit: 100, credit: 0 }], '2100', '1200');
    expect(result).toEqual({ outputTax: 0, inputTax: 0, netPayable: 0 });
  });
});
