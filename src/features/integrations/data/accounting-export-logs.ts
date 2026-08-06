import { prisma } from '@/core/infrastructure/db/prisma';

export function getAccountingExportLogs(organizationId: string, take = 50) {
  return prisma.accountingExportLog.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    take,
  });
}
