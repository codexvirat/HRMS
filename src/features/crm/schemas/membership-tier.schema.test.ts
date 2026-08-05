import { describe, expect, it } from 'vitest';

import { membershipTierSchema } from './membership-tier.schema';

describe('membershipTierSchema', () => {
  it('accepts a valid tier', () => {
    const result = membershipTierSchema.safeParse({
      name: 'Gold',
      minPoints: '500',
      discountPercent: '10',
      sortOrder: '2',
    });
    expect(result.success).toBe(true);
  });

  it('defaults discountPercent and sortOrder when omitted', () => {
    const result = membershipTierSchema.safeParse({ name: 'Bronze', minPoints: '0' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.discountPercent).toBe(0);
      expect(result.data.sortOrder).toBe(0);
    }
  });

  it('rejects a negative minPoints', () => {
    expect(membershipTierSchema.safeParse({ name: 'Bronze', minPoints: '-1' }).success).toBe(false);
  });

  it('rejects a discountPercent above 100', () => {
    expect(
      membershipTierSchema.safeParse({ name: 'Gold', minPoints: '0', discountPercent: '101' })
        .success,
    ).toBe(false);
  });

  it('rejects a missing name', () => {
    expect(membershipTierSchema.safeParse({ name: '', minPoints: '0' }).success).toBe(false);
  });
});
