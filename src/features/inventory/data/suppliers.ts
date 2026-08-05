import { prisma } from '@/core/infrastructure/db/prisma';

export function getSuppliers(organizationId: string) {
  return prisma.supplier.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
  });
}
