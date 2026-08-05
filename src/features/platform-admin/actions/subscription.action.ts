'use server';

import { revalidatePath } from 'next/cache';

import { logAudit } from '@/core/infrastructure/auth/audit-log';
import { requirePlatformAdmin } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { subscriptionSchema } from '../schemas/subscription.schema';
import type { ActionResult } from './action-result';

function parseSubscriptionForm(formData: FormData) {
  return subscriptionSchema.safeParse({
    planId: formData.get('planId'),
    status: formData.get('status'),
    currentPeriodEnd: formData.get('currentPeriodEnd'),
  });
}

/**
 * Internal bookkeeping only — this is the platform admin's own record of
 * which plan/status an org is on, not a real billing integration. No
 * Stripe/Razorpay calls happen here (that's Phase 11 Integrations
 * territory); see the model's doc comment in schema.prisma.
 */
export async function createSubscription(
  organizationId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePlatformAdmin();

  const parsed = parseSubscriptionForm(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.subscription.findUnique({ where: { organizationId } });
  if (existing) {
    return { success: false, error: 'This organization already has a subscription.' };
  }

  const subscription = await prisma.subscription.create({
    data: {
      organizationId,
      planId: parsed.data.planId,
      status: parsed.data.status,
      currentPeriodEnd: new Date(parsed.data.currentPeriodEnd),
    },
  });

  await logAudit({
    action: 'subscription.created',
    entityType: 'Subscription',
    entityId: subscription.id,
    organizationId,
    userId: session.user.id,
    metadata: { planId: parsed.data.planId, status: parsed.data.status },
  });

  revalidatePath('/admin/platform/subscriptions');
  return { success: true };
}

export async function updateSubscription(
  subscriptionId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePlatformAdmin();

  const subscription = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
  if (!subscription) {
    return { success: false, error: 'Subscription not found.' };
  }

  const parsed = parseSubscriptionForm(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.subscription.update({
    where: { id: subscriptionId },
    data: {
      planId: parsed.data.planId,
      status: parsed.data.status,
      currentPeriodEnd: new Date(parsed.data.currentPeriodEnd),
    },
  });

  await logAudit({
    action: 'subscription.updated',
    entityType: 'Subscription',
    entityId: subscriptionId,
    organizationId: subscription.organizationId,
    userId: session.user.id,
    metadata: { planId: parsed.data.planId, status: parsed.data.status },
  });

  revalidatePath('/admin/platform/subscriptions');
  return { success: true };
}
