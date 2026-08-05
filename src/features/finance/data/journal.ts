import { prisma } from '@/core/infrastructure/db/prisma';
import type { JournalSourceType } from '@/generated/prisma/client';

export interface JournalEntryFilters {
  sourceType?: JournalSourceType;
  from?: Date;
  to?: Date;
  take?: number;
}

export function getJournalEntries(organizationId: string, filters: JournalEntryFilters = {}) {
  return prisma.journalEntry.findMany({
    where: {
      organizationId,
      sourceType: filters.sourceType,
      entryDate: {
        gte: filters.from,
        lte: filters.to,
      },
    },
    include: { lines: { include: { account: true } } },
    orderBy: { entryDate: 'desc' },
    take: filters.take,
  });
}

export function getJournalEntryById(organizationId: string, id: string) {
  return prisma.journalEntry.findFirst({
    where: { id, organizationId },
    include: { lines: { include: { account: true } } },
  });
}
