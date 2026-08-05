import { prisma } from '@/core/infrastructure/db/prisma';

export function getTaxRates(organizationId: string) {
  return prisma.taxRate.findMany({ where: { organizationId }, orderBy: { name: 'asc' } });
}
