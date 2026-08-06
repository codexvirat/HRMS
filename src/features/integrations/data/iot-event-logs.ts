import { prisma } from '@/core/infrastructure/db/prisma';

export function getIotEventLogs(organizationId: string, take = 100) {
  return prisma.iotEventLog.findMany({
    where: { organizationId },
    orderBy: { receivedAt: 'desc' },
    take,
  });
}
