import { describe, expect, it } from 'vitest';

import { registerSchema, slugifyOrganizationName } from './register.schema';

const validInput = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  password: 'Password123',
  confirmPassword: 'Password123',
  organizationName: 'Coastal Hospitality Group',
};

describe('registerSchema', () => {
  it('accepts valid matching passwords', () => {
    expect(registerSchema.safeParse(validInput).success).toBe(true);
  });

  it('rejects mismatched passwords', () => {
    const result = registerSchema.safeParse({ ...validInput, confirmPassword: 'Different123' });
    expect(result.success).toBe(false);
  });

  it('rejects a weak password', () => {
    const result = registerSchema.safeParse({
      ...validInput,
      password: 'weak',
      confirmPassword: 'weak',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a missing organization name', () => {
    const result = registerSchema.safeParse({ ...validInput, organizationName: 'a' });
    expect(result.success).toBe(false);
  });
});

describe('slugifyOrganizationName', () => {
  it('produces a lowercase hyphenated slug with a unique suffix', () => {
    const slug = slugifyOrganizationName('Coastal Hospitality Group');
    expect(slug).toMatch(/^coastal-hospitality-group-[a-z0-9]+$/);
  });

  it('handles names with no alphanumeric characters', () => {
    const slug = slugifyOrganizationName('!!!');
    expect(slug).toMatch(/^org-[a-z0-9]+$/);
  });
});
