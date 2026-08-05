import { prisma } from '@/core/infrastructure/db/prisma';

import { getUpcomingAnniversaries, getUpcomingBirthdays } from './customers';

export interface TierDistributionEntry {
  tierId: string | null;
  tierName: string;
  count: number;
}

export interface CrmOverviewStats {
  totalCustomers: number;
  tierDistribution: TierDistributionEntry[];
  upcomingBirthdaysCount: number;
  upcomingAnniversariesCount: number;
  activeCouponsCount: number;
  lastCampaignSent: { id: string; name: string; sentAt: Date } | null;
}

const UPCOMING_WINDOW_DAYS = 30;

export async function getCrmOverviewStats(organizationId: string): Promise<CrmOverviewStats> {
  const [
    totalCustomers,
    tiers,
    tierGroups,
    untieredCount,
    upcomingBirthdays,
    upcomingAnniversaries,
    activeCouponsCount,
    lastCampaignSent,
  ] = await Promise.all([
    prisma.customer.count({ where: { organizationId } }),
    prisma.membershipTier.findMany({
      where: { organizationId },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.customer.groupBy({
      by: ['membershipTierId'],
      where: { organizationId, membershipTierId: { not: null } },
      _count: { _all: true },
    }),
    prisma.customer.count({ where: { organizationId, membershipTierId: null } }),
    getUpcomingBirthdays(organizationId, UPCOMING_WINDOW_DAYS),
    getUpcomingAnniversaries(organizationId, UPCOMING_WINDOW_DAYS),
    prisma.coupon.count({ where: { organizationId, isActive: true } }),
    prisma.campaign.findFirst({
      where: { organizationId, status: 'SENT', sentAt: { not: null } },
      orderBy: { sentAt: 'desc' },
      select: { id: true, name: true, sentAt: true },
    }),
  ]);

  const countByTier = new Map(tierGroups.map((g) => [g.membershipTierId, g._count._all]));
  const tierDistribution: TierDistributionEntry[] = tiers.map((tier) => ({
    tierId: tier.id,
    tierName: tier.name,
    count: countByTier.get(tier.id) ?? 0,
  }));
  if (untieredCount > 0) {
    tierDistribution.push({ tierId: null, tierName: 'Unassigned', count: untieredCount });
  }

  return {
    totalCustomers,
    tierDistribution,
    upcomingBirthdaysCount: upcomingBirthdays.length,
    upcomingAnniversariesCount: upcomingAnniversaries.length,
    activeCouponsCount,
    lastCampaignSent:
      lastCampaignSent && lastCampaignSent.sentAt
        ? { id: lastCampaignSent.id, name: lastCampaignSent.name, sentAt: lastCampaignSent.sentAt }
        : null,
  };
}
