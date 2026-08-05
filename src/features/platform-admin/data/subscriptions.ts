import { prisma } from '@/core/infrastructure/db/prisma';

export interface SubscriptionRow {
  id: string;
  organizationId: string;
  organizationName: string;
  planId: string;
  planName: string;
  status: string;
  currentPeriodEnd: Date;
}

export async function getAllSubscriptions(): Promise<SubscriptionRow[]> {
  const subscriptions = await prisma.subscription.findMany({
    include: { organization: { select: { name: true } }, plan: { select: { name: true } } },
    orderBy: { currentPeriodEnd: 'asc' },
  });

  return subscriptions.map((sub) => ({
    id: sub.id,
    organizationId: sub.organizationId,
    organizationName: sub.organization.name,
    planId: sub.planId,
    planName: sub.plan.name,
    status: sub.status,
    currentPeriodEnd: sub.currentPeriodEnd,
  }));
}

/** Organizations with no Subscription row yet — candidates to put on a plan for the first time. */
export function getOrganizationsWithoutSubscription() {
  return prisma.organization.findMany({
    where: { subscription: null },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}
