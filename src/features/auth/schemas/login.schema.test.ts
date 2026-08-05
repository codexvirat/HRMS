import { describe, expect, it } from 'vitest';

import { loginSchema } from './login.schema';

describe('loginSchema', () => {
  it('accepts a valid login', () => {
    expect(loginSchema.safeParse({ email: 'jane@example.com', password: 'hunter2' }).success).toBe(
      true,
    );
  });

  it('rejects an invalid email', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'hunter2' }).success).toBe(
      false,
    );
  });

  it('rejects an empty password', () => {
    expect(loginSchema.safeParse({ email: 'jane@example.com', password: '' }).success).toBe(false);
  });
});
