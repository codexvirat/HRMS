import { describe, expect, it } from 'vitest';

import { computeCouponDiscount } from './coupon-math';

describe('computeCouponDiscount', () => {
  it('computes a percent discount', () => {
    expect(computeCouponDiscount({ discountType: 'PERCENT', discountValue: 10 }, 200)).toBe(20);
  });

  it('computes a fixed discount', () => {
    expect(computeCouponDiscount({ discountType: 'FIXED', discountValue: 50 }, 200)).toBe(50);
  });

  it('caps a fixed discount at the subtotal', () => {
    expect(computeCouponDiscount({ discountType: 'FIXED', discountValue: 500 }, 200)).toBe(200);
  });

  it('caps a percent discount over 100% at the subtotal', () => {
    expect(computeCouponDiscount({ discountType: 'PERCENT', discountValue: 150 }, 200)).toBe(200);
  });

  it('returns 0 for a zero or negative subtotal', () => {
    expect(computeCouponDiscount({ discountType: 'FIXED', discountValue: 50 }, 0)).toBe(0);
    expect(computeCouponDiscount({ discountType: 'FIXED', discountValue: 50 }, -10)).toBe(0);
  });

  it('rounds to the cent', () => {
    expect(computeCouponDiscount({ discountType: 'PERCENT', discountValue: 33.333 }, 100)).toBe(
      33.33,
    );
  });
});
