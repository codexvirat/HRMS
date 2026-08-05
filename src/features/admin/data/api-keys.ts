import { prisma } from '@/core/infrastructure/db/prisma';

export function getApiKeys(organizationId: string) {
  return prisma.apiKey.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
  });
}
