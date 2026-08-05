import { prisma } from '@/core/infrastructure/db/prisma';

export function getTables(organizationId: string) {
  return prisma.posTable.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    include: {
      orderTables: {
        where: { order: { status: 'OPEN' } },
        include: { order: { select: { id: true } } },
      },
    },
  });
}

export function getTableOptions(organizationId: string) {
  return prisma.posTable.findMany({
    where: { organizationId, status: 'AVAILABLE' },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, capacity: true },
  });
}
