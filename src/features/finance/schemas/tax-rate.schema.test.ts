import { describe, expect, it } from 'vitest';

import { taxRateSchema } from './tax-rate.schema';

describe('taxRateSchema', () => {
  it('accepts a valid tax rate', () => {
    const result = taxRateSchema.safeParse({ name: 'GST 18%', ratePercent: '18' });
    expect(result.success).toBe(true);
  });

  it('rejects a negative rate', () => {
    const result = taxRateSchema.safeParse({ name: 'GST', ratePercent: '-1' });
    expect(result.success).toBe(false);
  });

  it('rejects a rate above 100%', () => {
    const result = taxRateSchema.safeParse({ name: 'GST', ratePercent: '101' });
    expect(result.success).toBe(false);
  });

  it('rejects a missing name', () => {
    const result = taxRateSchema.safeParse({ name: '', ratePercent: '18' });
    expect(result.success).toBe(false);
  });
});
