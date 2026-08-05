import { describe, expect, it } from 'vitest';

import { invoicePaymentSchema } from './invoice-payment.schema';

describe('invoicePaymentSchema', () => {
  it('accepts a valid payment', () => {
    const result = invoicePaymentSchema.safeParse({ amount: '150.50', method: 'CASH' });
    expect(result.success).toBe(true);
  });

  it('rejects a zero amount', () => {
    const result = invoicePaymentSchema.safeParse({ amount: '0', method: 'CASH' });
    expect(result.success).toBe(false);
  });

  it('rejects a negative amount', () => {
    const result = invoicePaymentSchema.safeParse({ amount: '-10', method: 'CASH' });
    expect(result.success).toBe(false);
  });

  it('rejects an invalid method', () => {
    const result = invoicePaymentSchema.safeParse({ amount: '10', method: 'CRYPTO' });
    expect(result.success).toBe(false);
  });

  it('allows an optional bank account id', () => {
    const result = invoicePaymentSchema.safeParse({
      amount: '10',
      method: 'BANK_TRANSFER',
      bankAccountId: 'bank_1',
    });
    expect(result.success).toBe(true);
  });
});
