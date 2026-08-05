// Pure coupon discount math, deliberately free of any Prisma/env import so
// it can be unit-tested without pulling in the database/env chain (same
// rationale as finance/data/journal-math.ts and pos/data/order-totals.ts).

export type CouponDiscountKind = 'PERCENT' | 'FIXED';

export interface CouponDiscountInput {
  discountType: CouponDiscountKind;
  discountValue: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes the discount a coupon applies to an order subtotal. PERCENT is a
 * percentage of the subtotal; FIXED is a flat amount. Either way the result
 * is capped at the subtotal itself (and floored at 0) so a coupon can never
 * push an order's discount past its subtotal and make the total negative.
 */
export function computeCouponDiscount(coupon: CouponDiscountInput, subtotal: number): number {
  if (subtotal <= 0) return 0;

  const raw =
    coupon.discountType === 'PERCENT'
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;

  return round2(Math.max(0, Math.min(raw, subtotal)));
}
