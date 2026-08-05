import { describe, expect, it } from 'vitest';

import { createApiKeySchema } from './api-key.schema';

describe('createApiKeySchema', () => {
  it('accepts a valid name', () => {
    expect(createApiKeySchema.safeParse({ name: 'Point of sale integration' }).success).toBe(true);
  });

  it('trims whitespace', () => {
    const result = createApiKeySchema.safeParse({ name: '  My Key  ' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('My Key');
    }
  });

  it('rejects an empty name', () => {
    expect(createApiKeySchema.safeParse({ name: '' }).success).toBe(false);
    expect(createApiKeySchema.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('rejects a name over 60 characters', () => {
    expect(createApiKeySchema.safeParse({ name: 'a'.repeat(61) }).success).toBe(false);
  });
});
