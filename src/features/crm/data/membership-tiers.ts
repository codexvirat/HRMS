import { prisma } from '@/core/infrastructure/db/prisma';

export function getMembershipTiers(organizationId: string) {
  return prisma.membershipTier.findMany({
    where: { organizationId },
    orderBy: { sortOrder: 'asc' },
    include: { _count: { select: { customers: true } } },
  });
}

export function getMembershipTierOptions(organizationId: string) {
  return prisma.membershipTier.findMany({
    where: { organizationId },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true, minPoints: true },
  });
}
