import { prisma } from '@/core/infrastructure/db/prisma';

export function getRateOverrides(organizationId: string) {
  return prisma.rateOverride.findMany({
    where: { organizationId, date: { gte: new Date(new Date().toISOString().slice(0, 10)) } },
    orderBy: { date: 'asc' },
    include: { roomType: { select: { name: true } } },
  });
}
