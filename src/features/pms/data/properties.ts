import { prisma } from '@/core/infrastructure/db/prisma';

export function getProperties(organizationId: string) {
  return prisma.property.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    include: { _count: { select: { rooms: true } } },
  });
}

export function getPropertyOptions(organizationId: string) {
  return prisma.property.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });
}
