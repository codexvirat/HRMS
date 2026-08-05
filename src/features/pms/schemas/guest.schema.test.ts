import { describe, expect, it } from 'vitest';

import { guestSchema } from './guest.schema';

describe('guestSchema', () => {
  it('accepts a guest with only a name', () => {
    expect(guestSchema.safeParse({ name: 'Jane Doe' }).success).toBe(true);
  });

  it('rejects an invalid email when provided', () => {
    const result = guestSchema.safeParse({ name: 'Jane Doe', email: 'not-an-email' });
    expect(result.success).toBe(false);
  });
});
