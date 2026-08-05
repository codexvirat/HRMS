'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { membershipTierSchema } from '../schemas/membership-tier.schema';
import type { ActionResult } from './action-result';

export async function createMembershipTier(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = membershipTierSchema.safeParse({
    name: formData.get('name'),
    minPoints: formData.get('minPoints'),
    discountPercent: formData.get('discountPercent') || 0,
    sortOrder: formData.get('sortOrder') || 0,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.membershipTier.findFirst({
    where: { organizationId, name: parsed.data.name },
  });
  if (existing) {
    return { success: false, error: 'A tier with this name already exists.' };
  }

  await prisma.membershipTier.create({ data: { organizationId, ...parsed.data } });
  revalidatePath('/crm/tiers');
  return { success: true };
}

export async function updateMembershipTier(
  tierId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const tier = await prisma.membershipTier.findFirst({ where: { id: tierId, organizationId } });
  if (!tier) {
    return { success: false, error: 'Tier not found.' };
  }

  const parsed = membershipTierSchema.safeParse({
    name: formData.get('name'),
    minPoints: formData.get('minPoints'),
    discountPercent: formData.get('discountPercent') || 0,
    sortOrder: formData.get('sortOrder') || 0,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const clash = await prisma.membershipTier.findFirst({
    where: { organizationId, name: parsed.data.name, NOT: { id: tierId } },
  });
  if (clash) {
    return { success: false, error: 'A tier with this name already exists.' };
  }

  await prisma.membershipTier.update({ where: { id: tierId }, data: parsed.data });
  revalidatePath('/crm/tiers');
  return { success: true };
}

export async function deleteMembershipTier(tierId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const tier = await prisma.membershipTier.findFirst({ where: { id: tierId, organizationId } });
  if (!tier) {
    return { success: false, error: 'Tier not found.' };
  }

  const inUse = await prisma.customer.count({ where: { membershipTierId: tierId } });
  if (inUse > 0) {
    return { success: false, error: 'This tier is assigned to customers and cannot be deleted.' };
  }

  await prisma.membershipTier.delete({ where: { id: tierId } });
  revalidatePath('/crm/tiers');
  return { success: true };
}
