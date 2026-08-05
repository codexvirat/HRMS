import { prisma } from '@/core/infrastructure/db/prisma';

export function getWarehouses(organizationId: string) {
  return prisma.warehouse.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
  });
}

/**
 * The org's default receiving/consumption warehouse — simply the first one
 * created. There's no "is default" flag; this keeps single-warehouse
 * organizations (the common case) working without extra setup.
 */
export function getDefaultWarehouse(organizationId: string) {
  return prisma.warehouse.findFirst({
    where: { organizationId },
    orderBy: { createdAt: 'asc' },
  });
}
