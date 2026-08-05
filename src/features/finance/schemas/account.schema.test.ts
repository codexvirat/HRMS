import { describe, expect, it } from 'vitest';

import { chartOfAccountSchema } from './account.schema';

describe('chartOfAccountSchema', () => {
  it('accepts a valid custom account', () => {
    const result = chartOfAccountSchema.safeParse({
      code: '5100',
      name: 'Marketing Expense',
      type: 'EXPENSE',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a missing code', () => {
    const result = chartOfAccountSchema.safeParse({ code: '', name: 'Marketing', type: 'EXPENSE' });
    expect(result.success).toBe(false);
  });

  it('rejects an invalid account type', () => {
    const result = chartOfAccountSchema.safeParse({
      code: '5100',
      name: 'Marketing',
      type: 'REVENUE',
    });
    expect(result.success).toBe(false);
  });
});
