import { prisma } from '@/core/infrastructure/db/prisma';

export function getUnitsOfMeasure(organizationId: string) {
  return prisma.unitOfMeasure.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
  });
}
