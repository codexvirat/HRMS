import { describe, expect, it } from 'vitest';

import { inviteMemberSchema, updateMemberRoleSchema } from './invite-member.schema';

describe('inviteMemberSchema', () => {
  it('accepts a valid invite', () => {
    const result = inviteMemberSchema.safeParse({ email: 'new.hire@example.com', role: 'staff' });
    expect(result.success).toBe(true);
  });

  it('lowercases the email', () => {
    const result = inviteMemberSchema.safeParse({ email: 'New.Hire@Example.com', role: 'staff' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('new.hire@example.com');
    }
  });

  it('rejects an invalid email', () => {
    const result = inviteMemberSchema.safeParse({ email: 'not-an-email', role: 'staff' });
    expect(result.success).toBe(false);
  });

  it('rejects a role outside the code-defined set', () => {
    const result = inviteMemberSchema.safeParse({ email: 'a@b.com', role: 'superuser' });
    expect(result.success).toBe(false);
  });
});

describe('updateMemberRoleSchema', () => {
  it('accepts each of the four code-defined roles', () => {
    for (const role of ['owner', 'admin', 'manager', 'staff']) {
      expect(updateMemberRoleSchema.safeParse({ role }).success).toBe(true);
    }
  });

  it('rejects an unknown role', () => {
    expect(updateMemberRoleSchema.safeParse({ role: 'ceo' }).success).toBe(false);
  });
});
