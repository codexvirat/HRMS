import { prisma } from '@/core/infrastructure/db/prisma';

export function getInventoryCategories(organizationId: string) {
  return prisma.inventoryCategory.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
  });
}
