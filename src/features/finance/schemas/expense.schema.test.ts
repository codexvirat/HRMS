import { describe, expect, it } from 'vitest';

import { expenseSchema } from './expense.schema';

const base = {
  categoryAccountId: 'acc_1',
  description: 'Office supplies',
  amount: '100',
  taxAmount: '0',
  expenseDate: '2026-08-05',
};

describe('expenseSchema', () => {
  it('accepts a valid cash expense', () => {
    const result = expenseSchema.safeParse({ ...base, method: 'CASH' });
    expect(result.success).toBe(true);
  });

  it('rejects a zero amount', () => {
    const result = expenseSchema.safeParse({ ...base, amount: '0', method: 'CASH' });
    expect(result.success).toBe(false);
  });

  it('rejects a negative tax amount', () => {
    const result = expenseSchema.safeParse({ ...base, taxAmount: '-5', method: 'CASH' });
    expect(result.success).toBe(false);
  });

  it('rejects a missing description', () => {
    const result = expenseSchema.safeParse({ ...base, description: '', method: 'CASH' });
    expect(result.success).toBe(false);
  });

  it('requires a bank account when the method is BANK_TRANSFER', () => {
    const result = expenseSchema.safeParse({ ...base, method: 'BANK_TRANSFER' });
    expect(result.success).toBe(false);
  });

  it('requires a bank account when the method is CARD', () => {
    const result = expenseSchema.safeParse({ ...base, method: 'CARD' });
    expect(result.success).toBe(false);
  });

  it('accepts BANK_TRANSFER when a bank account is provided', () => {
    const result = expenseSchema.safeParse({
      ...base,
      method: 'BANK_TRANSFER',
      bankAccountId: 'bank_1',
    });
    expect(result.success).toBe(true);
  });

  it('does not require a bank account for UPI', () => {
    const result = expenseSchema.safeParse({ ...base, method: 'UPI' });
    expect(result.success).toBe(true);
  });
});
