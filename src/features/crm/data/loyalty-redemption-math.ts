// Pure loyalty-redemption math, deliberately free of any Prisma/env import
// so it can be unit-tested without pulling in the database/env chain (same
// rationale as coupon-math.ts).

// Inverse of POS_LOYALTY_POINTS_PER_CURRENCY_UNIT (loyalty-points.ts: 10
// currency units earns 1 point) — redeeming what you earned is
// value-neutral by design, not an arbitrary second ratio.
export const POS_LOYALTY_POINT_VALUE = 0.1;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Converts a points redemption into an order discount, capped at the
 * subtotal (and floored at 0) — same rule computeCouponDiscount uses, so a
 * redemption can never push an order's discount past its subtotal.
 */
export function computeLoyaltyRedemptionDiscount(points: number, subtotal: number): number {
  if (points <= 0 || subtotal <= 0) return 0;
  const raw = points * POS_LOYALTY_POINT_VALUE;
  return round2(Math.max(0, Math.min(raw, subtotal)));
}
