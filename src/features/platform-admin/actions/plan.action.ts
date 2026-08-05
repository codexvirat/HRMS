'use server';

import { revalidatePath } from 'next/cache';

import { logAudit } from '@/core/infrastructure/auth/audit-log';
import { requirePlatformAdmin } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { planSchema } from '../schemas/plan.schema';
import type { ActionResult } from './action-result';

function parsePlanForm(formData: FormData) {
  return planSchema.safeParse({
    name: formData.get('name'),
    slug: formData.get('slug'),
    priceMonthly: formData.get('priceMonthly'),
    priceYearly: formData.get('priceYearly'),
    maxUsers: formData.get('maxUsers'),
    maxProperties: formData.get('maxProperties'),
    features: formData.get('features'),
    isActive: formData.get('isActive') ? 'true' : 'false',
  });
}

export async function createPlan(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePlatformAdmin();

  const parsed = parsePlanForm(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.plan.findUnique({ where: { slug: parsed.data.slug } });
  if (existing) {
    return { success: false, error: 'A plan with this slug already exists.' };
  }

  const plan = await prisma.plan.create({ data: parsed.data });

  await logAudit({
    action: 'plan.created',
    entityType: 'Plan',
    entityId: plan.id,
    userId: session.user.id,
    metadata: { name: plan.name, slug: plan.slug },
  });

  revalidatePath('/admin/platform/plans');
  return { success: true };
}

export async function updatePlan(
  planId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePlatformAdmin();

  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan) {
    return { success: false, error: 'Plan not found.' };
  }

  const parsed = parsePlanForm(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const slugClash = await prisma.plan.findFirst({
    where: { slug: parsed.data.slug, id: { not: planId } },
  });
  if (slugClash) {
    return { success: false, error: 'A plan with this slug already exists.' };
  }

  await prisma.plan.update({ where: { id: planId }, data: parsed.data });

  await logAudit({
    action: 'plan.updated',
    entityType: 'Plan',
    entityId: planId,
    userId: session.user.id,
    metadata: { name: parsed.data.name, slug: parsed.data.slug },
  });

  revalidatePath('/admin/platform/plans');
  return { success: true };
}

export async function togglePlanActive(planId: string): Promise<ActionResult> {
  const session = await requirePlatformAdmin();

  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan) {
    return { success: false, error: 'Plan not found.' };
  }

  await prisma.plan.update({ where: { id: planId }, data: { isActive: !plan.isActive } });

  await logAudit({
    action: plan.isActive ? 'plan.deactivated' : 'plan.activated',
    entityType: 'Plan',
    entityId: planId,
    userId: session.user.id,
  });

  revalidatePath('/admin/platform/plans');
  return { success: true };
}

export async function deletePlan(planId: string): Promise<ActionResult> {
  const session = await requirePlatformAdmin();

  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan) {
    return { success: false, error: 'Plan not found.' };
  }

  const inUse = await prisma.subscription.count({ where: { planId } });
  if (inUse > 0) {
    return {
      success: false,
      error:
        'This plan has organizations subscribed to it and cannot be deleted. Deactivate it instead.',
    };
  }

  await prisma.plan.delete({ where: { id: planId } });

  await logAudit({
    action: 'plan.deleted',
    entityType: 'Plan',
    entityId: planId,
    userId: session.user.id,
    metadata: { name: plan.name, slug: plan.slug },
  });

  revalidatePath('/admin/platform/plans');
  return { success: true };
}
