import { prisma } from '@/core/infrastructure/db/prisma';

export function getStockTransfers(organizationId: string) {
  return prisma.stockTransfer.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    include: {
      fromWarehouse: { select: { name: true } },
      toWarehouse: { select: { name: true } },
      items: { select: { id: true } },
    },
  });
}
