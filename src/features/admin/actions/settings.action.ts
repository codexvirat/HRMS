'use server';

import { revalidatePath } from 'next/cache';

import { logAudit } from '@/core/infrastructure/auth/audit-log';
import { requireActiveOrganizationId, requireSession } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { canManageOrgSettings } from '../data/permissions';
import { orgProfileSchema } from '../schemas/org-settings.schema';
import type { ActionResult } from './action-result';

export async function updateOrgSettings(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  if (!(await canManageOrgSettings(organizationId))) {
    return { success: false, error: 'Only owners and admins can change organization settings.' };
  }

  const parsed = orgProfileSchema.safeParse({
    name: formData.get('name'),
    timezone: formData.get('timezone'),
    currency: formData.get('currency'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.organization.update({
    where: { id: organizationId },
    data: {
      name: parsed.data.name,
      settings: {
        ...(parsed.data.timezone ? { timezone: parsed.data.timezone } : {}),
        ...(parsed.data.currency ? { currency: parsed.data.currency } : {}),
      },
    },
  });

  await logAudit({
    action: 'organization.settings_updated',
    entityType: 'Organization',
    entityId: organizationId,
    organizationId,
    userId: session.user.id,
    metadata: {
      name: parsed.data.name,
      timezone: parsed.data.timezone,
      currency: parsed.data.currency,
    },
  });

  revalidatePath('/admin/settings');
  return { success: true };
}
