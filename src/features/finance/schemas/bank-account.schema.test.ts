import { describe, expect, it } from 'vitest';

import { bankAccountSchema } from './bank-account.schema';

describe('bankAccountSchema', () => {
  it('accepts a valid bank account', () => {
    const result = bankAccountSchema.safeParse({
      name: 'Main Operating Account',
      bankName: 'HDFC Bank',
      accountNumber: '000123456789',
      openingBalance: '5000',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a negative opening balance', () => {
    const result = bankAccountSchema.safeParse({
      name: 'Main',
      bankName: 'HDFC',
      accountNumber: '123',
      openingBalance: '-1',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a missing account number', () => {
    const result = bankAccountSchema.safeParse({
      name: 'Main',
      bankName: 'HDFC',
      accountNumber: '',
      openingBalance: '0',
    });
    expect(result.success).toBe(false);
  });
});
