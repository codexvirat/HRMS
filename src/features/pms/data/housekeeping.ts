import { prisma } from '@/core/infrastructure/db/prisma';

export function getHousekeepingTasks(organizationId: string) {
  return prisma.housekeepingTask.findMany({
    where: { organizationId, status: { not: 'DONE' } },
    orderBy: { createdAt: 'asc' },
    include: { room: { select: { number: true, floor: true } } },
  });
}
