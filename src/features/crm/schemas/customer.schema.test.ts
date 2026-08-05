import { describe, expect, it } from 'vitest';

import { customerSchema } from './customer.schema';

describe('customerSchema', () => {
  it('accepts a minimal valid customer (phone only)', () => {
    expect(customerSchema.safeParse({ phone: '+1 555 0100' }).success).toBe(true);
  });

  it('accepts a fully populated customer', () => {
    const result = customerSchema.safeParse({
      phone: '9876543210',
      name: 'Asha Rao',
      email: 'asha@example.com',
      dateOfBirth: '1990-05-01',
      anniversaryDate: '2015-11-20',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a missing phone', () => {
    expect(customerSchema.safeParse({ phone: '' }).success).toBe(false);
  });

  it('rejects an invalid email', () => {
    expect(customerSchema.safeParse({ phone: '12345', email: 'not-an-email' }).success).toBe(false);
  });
});
