import { prisma } from '@/core/infrastructure/db/prisma';

export function getStockAdjustments(organizationId: string) {
  return prisma.stockAdjustment.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    include: { warehouse: { select: { name: true } }, items: { select: { id: true } } },
  });
}
