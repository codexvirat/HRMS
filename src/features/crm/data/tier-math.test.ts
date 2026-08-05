import { describe, expect, it } from 'vitest';

import { resolveMembershipTier } from './tier-math';

const tiers = [
  { id: 'bronze', minPoints: 0 },
  { id: 'silver', minPoints: 100 },
  { id: 'gold', minPoints: 500 },
];

describe('resolveMembershipTier', () => {
  it('picks the highest tier the points qualify for', () => {
    expect(resolveMembershipTier(650, tiers)?.id).toBe('gold');
    expect(resolveMembershipTier(500, tiers)?.id).toBe('gold');
    expect(resolveMembershipTier(499, tiers)?.id).toBe('silver');
    expect(resolveMembershipTier(100, tiers)?.id).toBe('silver');
    expect(resolveMembershipTier(0, tiers)?.id).toBe('bronze');
  });

  it('returns null when no tier is configured', () => {
    expect(resolveMembershipTier(1000, [])).toBeNull();
  });

  it('returns null when the points balance is below every threshold', () => {
    const positiveOnly = [{ id: 'silver', minPoints: 100 }];
    expect(resolveMembershipTier(50, positiveOnly)).toBeNull();
  });

  it('is unaffected by input order', () => {
    const shuffled = [tiers[2], tiers[0], tiers[1]];
    expect(resolveMembershipTier(200, shuffled)?.id).toBe('silver');
  });

  it('breaks a tie on minPoints by the first match', () => {
    const tied = [
      { id: 'a', minPoints: 100 },
      { id: 'b', minPoints: 100 },
    ];
    expect(resolveMembershipTier(150, tied)?.id).toBe('a');
  });
});
