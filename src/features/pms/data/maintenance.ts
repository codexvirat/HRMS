import { prisma } from '@/core/infrastructure/db/prisma';

export function getMaintenanceTickets(organizationId: string) {
  return prisma.maintenanceTicket.findMany({
    where: { organizationId },
    orderBy: [{ status: 'asc' }, { priority: 'desc' }, { createdAt: 'desc' }],
    include: { room: { select: { number: true, floor: true } } },
  });
}
