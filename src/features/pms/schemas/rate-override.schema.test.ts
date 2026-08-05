import { describe, expect, it } from 'vitest';

import { rateOverrideSchema } from './rate-override.schema';

describe('rateOverrideSchema', () => {
  it('accepts a valid override', () => {
    const result = rateOverrideSchema.safeParse({
      roomTypeId: 'rt_1',
      date: '2026-12-25',
      rate: '250',
      reason: 'Holiday surge',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a non-positive rate', () => {
    const result = rateOverrideSchema.safeParse({
      roomTypeId: 'rt_1',
      date: '2026-12-25',
      rate: '0',
    });
    expect(result.success).toBe(false);
  });
});
