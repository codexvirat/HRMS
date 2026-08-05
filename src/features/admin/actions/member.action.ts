'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';

import { auth } from '@/core/infrastructure/auth/auth';
import { logAudit } from '@/core/infrastructure/auth/audit-log';
import { requireActiveOrganizationId, requireSession } from '@/core/infrastructure/auth/session';
import { env } from '@/lib/env';

import { inviteMemberSchema, updateMemberRoleSchema } from '../schemas/invite-member.schema';
import type { ActionResult } from './action-result';

/** Better Auth's organization endpoints throw a better-call APIError with a `.body.message`. */
function describeAuthError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'body' in error) {
    const body = (error as { body?: { message?: string } }).body;
    if (body?.message) return body.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export interface InviteMemberResult extends ActionResult {
  /**
   * The accept-invitation link — there is no real email delivery yet (same
   * TODO as password reset/magic link in auth.ts), so the inviter is shown
   * this link once to copy and share manually.
   */
  inviteLink?: string;
}

export async function inviteMember(
  _prev: InviteMemberResult | null,
  formData: FormData,
): Promise<InviteMemberResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  const parsed = inviteMemberSchema.safeParse({
    email: formData.get('email'),
    role: formData.get('role'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const invitation = await auth.api.createInvitation({
      body: { email: parsed.data.email, role: parsed.data.role, organizationId },
      headers: await headers(),
    });

    await logAudit({
      action: 'member.invited',
      entityType: 'Invitation',
      entityId: invitation.id,
      organizationId,
      userId: session.user.id,
      metadata: { email: parsed.data.email, role: parsed.data.role },
    });

    revalidatePath('/admin/members');
    return {
      success: true,
      inviteLink: `${env.NEXT_PUBLIC_APP_URL}/accept-invitation?id=${invitation.id}`,
    };
  } catch (error) {
    return { success: false, error: describeAuthError(error, 'Could not send the invitation.') };
  }
}

export async function updateMemberRole(
  memberId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  const parsed = updateMemberRoleSchema.safeParse({ role: formData.get('role') });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please select a valid role.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await auth.api.updateMemberRole({
      body: { memberId, role: parsed.data.role, organizationId },
      headers: await headers(),
    });

    await logAudit({
      action: 'member.role_changed',
      entityType: 'Member',
      entityId: memberId,
      organizationId,
      userId: session.user.id,
      metadata: { role: parsed.data.role },
    });

    revalidatePath('/admin/members');
    return { success: true };
  } catch (error) {
    return { success: false, error: describeAuthError(error, 'Could not update the member role.') };
  }
}

export async function removeMember(memberIdOrEmail: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  try {
    await auth.api.removeMember({
      body: { memberIdOrEmail, organizationId },
      headers: await headers(),
    });

    await logAudit({
      action: 'member.removed',
      entityType: 'Member',
      entityId: memberIdOrEmail,
      organizationId,
      userId: session.user.id,
    });

    revalidatePath('/admin/members');
    return { success: true };
  } catch (error) {
    return { success: false, error: describeAuthError(error, 'Could not remove this member.') };
  }
}

export async function cancelInvitation(invitationId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  try {
    await auth.api.cancelInvitation({
      body: { invitationId },
      headers: await headers(),
    });

    await logAudit({
      action: 'invitation.cancelled',
      entityType: 'Invitation',
      entityId: invitationId,
      organizationId,
      userId: session.user.id,
    });

    revalidatePath('/admin/members');
    return { success: true };
  } catch (error) {
    return { success: false, error: describeAuthError(error, 'Could not cancel this invitation.') };
  }
}
