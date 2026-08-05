import { prisma } from '@/core/infrastructure/db/prisma';

export function getPurchaseOrders(organizationId: string) {
  return prisma.purchaseOrder.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    include: { supplier: { select: { name: true } }, items: { select: { id: true } } },
  });
}

export function getPurchaseOrderById(organizationId: string, poId: string) {
  return prisma.purchaseOrder.findFirst({
    where: { id: poId, organizationId },
    include: {
      supplier: true,
      items: { include: { item: { select: { name: true, sku: true, unit: true } } } },
    },
  });
}
