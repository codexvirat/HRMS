import { prisma } from '@/core/infrastructure/db/prisma';

export function getChannelConnections(organizationId: string) {
  return prisma.channelConnection.findMany({
    where: { organizationId },
    orderBy: { channel: 'asc' },
  });
}

export function getChannelConnectionById(organizationId: string, id: string) {
  return prisma.channelConnection.findFirst({ where: { id, organizationId } });
}
