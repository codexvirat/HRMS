import { describe, expect, it } from 'vitest';

import { couponSchema } from './coupon.schema';

describe('couponSchema', () => {
  it('accepts a valid percent coupon', () => {
    const result = couponSchema.safeParse({
      code: 'welcome10',
      discountType: 'PERCENT',
      discountValue: '10',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.code).toBe('WELCOME10');
      expect(result.data.isActive).toBe(true);
    }
  });

  it('accepts a valid fixed coupon above 100', () => {
    const result = couponSchema.safeParse({
      code: 'FLAT500',
      discountType: 'FIXED',
      discountValue: '500',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a percent discount above 100', () => {
    const result = couponSchema.safeParse({
      code: 'TOOBIG',
      discountType: 'PERCENT',
      discountValue: '150',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a non-positive discount value', () => {
    expect(
      couponSchema.safeParse({ code: 'ZERO', discountType: 'FIXED', discountValue: '0' }).success,
    ).toBe(false);
  });

  it('rejects validTo before validFrom', () => {
    const result = couponSchema.safeParse({
      code: 'BADRANGE',
      discountType: 'FIXED',
      discountValue: '10',
      validFrom: '2026-06-01',
      validTo: '2026-05-01',
    });
    expect(result.success).toBe(false);
  });

  it('accepts validTo after validFrom', () => {
    const result = couponSchema.safeParse({
      code: 'GOODRANGE',
      discountType: 'FIXED',
      discountValue: '10',
      validFrom: '2026-05-01',
      validTo: '2026-06-01',
    });
    expect(result.success).toBe(true);
  });

  it('parses isActive=false explicitly', () => {
    const result = couponSchema.safeParse({
      code: 'INACTIVE',
      discountType: 'FIXED',
      discountValue: '10',
      isActive: 'false',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.isActive).toBe(false);
    }
  });
});
