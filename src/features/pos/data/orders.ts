import { prisma } from '@/core/infrastructure/db/prisma';

export { computeOrderTotals, type OrderTotals } from './order-totals';

export function getActiveOrders(organizationId: string) {
  return prisma.posOrder.findMany({
    where: { organizationId, status: 'OPEN' },
    orderBy: { createdAt: 'desc' },
    include: {
      tables: { include: { table: { select: { name: true } } } },
      items: true,
    },
  });
}

export function getOrderById(organizationId: string, orderId: string) {
  return prisma.posOrder.findFirst({
    where: { id: orderId, organizationId },
    include: {
      tables: { include: { table: true } },
      items: { include: { menuItem: true }, orderBy: { createdAt: 'asc' } },
      payments: { orderBy: { createdAt: 'asc' } },
    },
  });
}

// Active-kitchen items across every open order — powers the KDS/chef screen.
export function getKitchenItems(organizationId: string) {
  return prisma.posOrderItem.findMany({
    where: {
      order: { organizationId, status: 'OPEN' },
      status: { in: ['PENDING', 'PREPARING', 'READY'] },
    },
    orderBy: { createdAt: 'asc' },
    include: {
      menuItem: { select: { name: true } },
      order: {
        select: {
          id: true,
          type: true,
          tables: { include: { table: { select: { name: true } } } },
        },
      },
    },
  });
}
