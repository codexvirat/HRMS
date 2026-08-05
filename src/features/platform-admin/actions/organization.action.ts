'use server';

import { revalidatePath } from 'next/cache';

import { logAudit } from '@/core/infrastructure/auth/audit-log';
import { requirePlatformAdmin } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import type { ActionResult } from './action-result';

export async function suspendOrganization(organizationId: string): Promise<ActionResult> {
  const session = await requirePlatformAdmin();

  const organization = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!organization) {
    return { success: false, error: 'Organization not found.' };
  }

  await prisma.organization.update({
    where: { id: organizationId },
    data: { status: 'SUSPENDED' },
  });

  await logAudit({
    action: 'organization.suspended',
    entityType: 'Organization',
    entityId: organizationId,
    organizationId,
    userId: session.user.id,
    metadata: { previousStatus: organization.status },
  });

  revalidatePath('/admin/platform/organizations');
  return { success: true };
}

export async function reactivateOrganization(organizationId: string): Promise<ActionResult> {
  const session = await requirePlatformAdmin();

  const organization = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!organization) {
    return { success: false, error: 'Organization not found.' };
  }

  await prisma.organization.update({ where: { id: organizationId }, data: { status: 'ACTIVE' } });

  await logAudit({
    action: 'organization.reactivated',
    entityType: 'Organization',
    entityId: organizationId,
    organizationId,
    userId: session.user.id,
    metadata: { previousStatus: organization.status },
  });

  revalidatePath('/admin/platform/organizations');
  return { success: true };
}
