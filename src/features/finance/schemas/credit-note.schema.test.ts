import { describe, expect, it } from 'vitest';

import { creditNoteSchema } from './credit-note.schema';

describe('creditNoteSchema', () => {
  it('accepts a credit note against an invoice', () => {
    const result = creditNoteSchema.safeParse({
      invoiceId: 'inv_1',
      amount: '50',
      reason: 'Guest complaint',
    });
    expect(result.success).toBe(true);
  });

  it('accepts a credit note against a POS order', () => {
    const result = creditNoteSchema.safeParse({
      posOrderId: 'order_1',
      amount: '20',
      reason: 'Wrong item served',
    });
    expect(result.success).toBe(true);
  });

  it('rejects when neither invoice nor order is set', () => {
    const result = creditNoteSchema.safeParse({ amount: '20', reason: 'Refund' });
    expect(result.success).toBe(false);
  });

  it('rejects when both invoice and order are set', () => {
    const result = creditNoteSchema.safeParse({
      invoiceId: 'inv_1',
      posOrderId: 'order_1',
      amount: '20',
      reason: 'Refund',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a zero amount', () => {
    const result = creditNoteSchema.safeParse({ invoiceId: 'inv_1', amount: '0', reason: 'x' });
    expect(result.success).toBe(false);
  });

  it('rejects a missing reason', () => {
    const result = creditNoteSchema.safeParse({ invoiceId: 'inv_1', amount: '10', reason: '' });
    expect(result.success).toBe(false);
  });
});
