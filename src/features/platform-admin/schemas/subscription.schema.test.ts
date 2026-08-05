import { describe, expect, it } from 'vitest';

import { subscriptionSchema } from './subscription.schema';

describe('subscriptionSchema', () => {
  it('accepts a valid subscription update', () => {
    const result = subscriptionSchema.safeParse({
      planId: 'plan_123',
      status: 'ACTIVE',
      currentPeriodEnd: '2026-12-31',
    });
    expect(result.success).toBe(true);
  });

  it('rejects an unknown status', () => {
    const result = subscriptionSchema.safeParse({
      planId: 'plan_123',
      status: 'LAPSED',
      currentPeriodEnd: '2026-12-31',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a missing plan', () => {
    const result = subscriptionSchema.safeParse({
      planId: '',
      status: 'ACTIVE',
      currentPeriodEnd: '2026-12-31',
    });
    expect(result.success).toBe(false);
  });
});
