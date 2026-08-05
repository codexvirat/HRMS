// Pure membership-tier resolution, deliberately free of any Prisma/env
// import so it can be unit-tested without pulling in the database/env
// chain (same rationale as finance/data/journal-math.ts).

export interface TierCandidate {
  id: string;
  minPoints: number;
}

/**
 * Picks the highest-qualifying tier for a given points balance: the tier
 * with the greatest `minPoints` that is still <= the customer's points.
 * Ties on `minPoints` are broken by whichever appears first in the input,
 * so callers should pass tiers pre-sorted by `sortOrder` if that order
 * matters. Returns null when no tier's threshold is met (including the
 * common case of an org with no tiers configured yet).
 */
export function resolveMembershipTier<T extends TierCandidate>(
  points: number,
  tiers: T[],
): T | null {
  let best: T | null = null;
  for (const tier of tiers) {
    if (tier.minPoints <= points && (best === null || tier.minPoints > best.minPoints)) {
      best = tier;
    }
  }
  return best;
}
