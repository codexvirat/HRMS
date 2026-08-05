import { describe, expect, it } from 'vitest';

import { computePosLoyaltyPoints } from './loyalty-points';

describe('computePosLoyaltyPoints', () => {
  it('awards 1 point per 10 currency units spent', () => {
    expect(computePosLoyaltyPoints(100)).toBe(10);
  });

  it('floors fractional points', () => {
    expect(computePosLoyaltyPoints(19)).toBe(1);
  });

  it('awards 0 points for a zero amount', () => {
    expect(computePosLoyaltyPoints(0)).toBe(0);
  });
});
