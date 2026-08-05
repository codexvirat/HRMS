// Pure loyalty-points math for POS visits, free of Prisma/env imports (same
// rationale as the other data/*-math.ts files in this feature).
//
// Mirrors the ratio PMS already uses (LOYALTY_POINTS_PER_CURRENCY_UNIT in
// pms/actions/reservation.action.ts: 1 point per 10 currency units spent)
// for consistency across modules, but is defined independently rather than
// imported from PMS — CRM shouldn't depend on PMS internals for a constant
// this small, and the two ratios are free to diverge later if the business
// wants different loyalty economics per channel.
export const POS_LOYALTY_POINTS_PER_CURRENCY_UNIT = 0.1;

export function computePosLoyaltyPoints(amount: number): number {
  return Math.floor(amount * POS_LOYALTY_POINTS_PER_CURRENCY_UNIT);
}
