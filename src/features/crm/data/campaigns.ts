import { prisma } from '@/core/infrastructure/db/prisma';
import type { Campaign } from '@/generated/prisma/client';

import { isSameCalendarMonth } from './date-match';

export function getCampaigns(organizationId: string) {
  return prisma.campaign.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    include: { audienceTier: { select: { name: true } } },
  });
}

export interface CampaignRecipient {
  id: string;
  phone: string;
  email: string | null;
}

/**
 * Resolves who a campaign's audience actually is at send time (not at
 * create time — a customer's birthday month or tier can change between
 * when a DRAFT campaign is created and when someone clicks "Send"). Falls
 * back to the ALL audience's shape for BIRTHDAY/ANNIVERSARY filtering,
 * since month-matching can't be expressed as a Prisma `where` filter
 * directly (Postgres has no portable "match month of a date column"
 * operator via Prisma's query API) — fetched in full and filtered in JS via
 * the same isSameCalendarMonth() used by getUpcomingBirthdays/Anniversaries.
 */
export async function resolveCampaignAudience(
  organizationId: string,
  campaign: Pick<Campaign, 'audience' | 'audienceTierId'>,
): Promise<CampaignRecipient[]> {
  const now = new Date();

  if (campaign.audience === 'TIER') {
    if (!campaign.audienceTierId) return [];
    const customers = await prisma.customer.findMany({
      where: { organizationId, membershipTierId: campaign.audienceTierId },
      select: { id: true, phone: true, email: true },
    });
    return customers;
  }

  if (campaign.audience === 'BIRTHDAY_THIS_MONTH') {
    const customers = await prisma.customer.findMany({
      where: { organizationId, dateOfBirth: { not: null } },
      select: { id: true, phone: true, email: true, dateOfBirth: true },
    });
    return customers.filter((c) => c.dateOfBirth && isSameCalendarMonth(c.dateOfBirth, now));
  }

  if (campaign.audience === 'ANNIVERSARY_THIS_MONTH') {
    const customers = await prisma.customer.findMany({
      where: { organizationId, anniversaryDate: { not: null } },
      select: { id: true, phone: true, email: true, anniversaryDate: true },
    });
    return customers.filter(
      (c) => c.anniversaryDate && isSameCalendarMonth(c.anniversaryDate, now),
    );
  }

  return prisma.customer.findMany({
    where: { organizationId },
    select: { id: true, phone: true, email: true },
  });
}
