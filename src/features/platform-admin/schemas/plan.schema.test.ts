import { describe, expect, it } from 'vitest';

import { planSchema } from './plan.schema';

describe('planSchema', () => {
  it('accepts a valid plan', () => {
    const result = planSchema.safeParse({
      name: 'Growth',
      slug: 'growth',
      priceMonthly: '49',
      priceYearly: '490',
      maxUsers: '10',
      maxProperties: '3',
      features: 'Multi-property, Priority support',
      isActive: 'true',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.maxUsers).toBe(10);
      expect(result.data.features).toEqual(['Multi-property', 'Priority support']);
    }
  });

  it('treats blank maxUsers/maxProperties as unlimited (null)', () => {
    const result = planSchema.safeParse({
      name: 'Enterprise',
      slug: 'enterprise',
      priceMonthly: '199',
      priceYearly: '1990',
      maxUsers: '',
      maxProperties: '',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.maxUsers).toBeNull();
      expect(result.data.maxProperties).toBeNull();
    }
  });

  it('rejects a negative price', () => {
    const result = planSchema.safeParse({
      name: 'Starter',
      slug: 'starter',
      priceMonthly: '-1',
      priceYearly: '0',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a slug with spaces or uppercase-only-after-normalization issues', () => {
    const result = planSchema.safeParse({
      name: 'Starter',
      slug: 'not a slug!',
      priceMonthly: '0',
      priceYearly: '0',
    });
    expect(result.success).toBe(false);
  });

  it('lowercases the slug', () => {
    const result = planSchema.safeParse({
      name: 'Starter',
      slug: 'STARTER-PLAN',
      priceMonthly: '0',
      priceYearly: '0',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.slug).toBe('starter-plan');
    }
  });

  it('rejects a non-integer maxUsers', () => {
    const result = planSchema.safeParse({
      name: 'Starter',
      slug: 'starter',
      priceMonthly: '0',
      priceYearly: '0',
      maxUsers: '2.5',
    });
    expect(result.success).toBe(false);
  });

  it('produces an empty features array when features is omitted', () => {
    const result = planSchema.safeParse({
      name: 'Starter',
      slug: 'starter',
      priceMonthly: '0',
      priceYearly: '0',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.features).toEqual([]);
    }
  });
});
