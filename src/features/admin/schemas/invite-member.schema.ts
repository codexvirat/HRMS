import { z } from 'zod';

// Mirrors the code-defined roles in src/core/infrastructure/auth/permissions.ts
// exactly — there is no DB-backed role table to validate against, so this
// enum is the single source of truth for "which role strings are legal" on
// the client and server sides of every admin form.
export const memberRoleSchema = z.enum(['owner', 'admin', 'manager', 'staff']);
export type MemberRole = z.infer<typeof memberRoleSchema>;

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  role: memberRoleSchema,
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const updateMemberRoleSchema = z.object({
  role: memberRoleSchema,
});
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
