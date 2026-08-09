import { describe, expect, it } from 'vitest';

import { computeLoyaltyRedemptionDiscount } from './loyalty-redemption-math';

describe('computeLoyaltyRedemptionDiscount', () => {
  it('converts points to a discount at $0.10 per point', () => {
    expect(computeLoyaltyRedemptionDiscount(50, 100)).toBe(5);
  });

  it('caps the discount at the subtotal', () => {
    expect(computeLoyaltyRedemptionDiscount(1000, 10)).toBe(10);
  });

  it('returns 0 for zero or negative points', () => {
    expect(computeLoyaltyRedemptionDiscount(0, 100)).toBe(0);
    expect(computeLoyaltyRedemptionDiscount(-5, 100)).toBe(0);
  });

  it('returns 0 when the subtotal is zero', () => {
    expect(computeLoyaltyRedemptionDiscount(50, 0)).toBe(0);
  });
});
