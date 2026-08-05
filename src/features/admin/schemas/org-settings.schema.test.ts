import { describe, expect, it } from 'vitest';

import { orgProfileSchema, orgSettingsSchema } from './org-settings.schema';

describe('orgSettingsSchema', () => {
  it('accepts empty optional fields', () => {
    expect(orgSettingsSchema.safeParse({}).success).toBe(true);
    expect(orgSettingsSchema.safeParse({ timezone: '', currency: '' }).success).toBe(true);
  });

  it('accepts a valid IANA-style timezone string and currency code', () => {
    const result = orgSettingsSchema.safeParse({ timezone: 'Asia/Kolkata', currency: 'inr' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.currency).toBe('INR');
    }
  });

  it('rejects a currency code that is not exactly 3 letters', () => {
    expect(orgSettingsSchema.safeParse({ currency: 'US' }).success).toBe(false);
    expect(orgSettingsSchema.safeParse({ currency: 'DOLLAR' }).success).toBe(false);
  });
});

describe('orgProfileSchema', () => {
  it('requires a non-empty name', () => {
    expect(orgProfileSchema.safeParse({ name: '' }).success).toBe(false);
    expect(orgProfileSchema.safeParse({ name: 'Coastal Hospitality Group' }).success).toBe(true);
  });
});
