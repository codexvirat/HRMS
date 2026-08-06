'use server';

import { prisma } from '@/core/infrastructure/db/prisma';

import { buildTallyXml, type TallyVoucherEntry } from '../data/tally-xml';

export interface TallyExportDateRange {
  from: Date;
  to: Date;
}

export interface GenerateTallyXmlResult {
  success: boolean;
  error?: string;
  xml?: string;
  voucherCount?: number;
}

/**
 * Pulls every JournalEntry (with its JournalLine/ChartOfAccount) in range
 * for this organization and renders it as a Tally-compatible XML document
 * via the pure buildTallyXml() builder — the Prisma query and the XML
 * shape are deliberately kept in separate functions/files so the XML shape
 * itself is unit-testable with fixture data (see data/tally-xml.test.ts).
 */
export async function generateTallyXml(
  organizationId: string,
  dateRange: TallyExportDateRange,
): Promise<GenerateTallyXmlResult> {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { name: true },
  });
  if (!organization) {
    return { success: false, error: 'Organization not found.' };
  }

  const entries = await prisma.journalEntry.findMany({
    where: {
      organizationId,
      entryDate: { gte: dateRange.from, lte: dateRange.to },
    },
    include: { lines: { include: { account: true } } },
    orderBy: { entryDate: 'asc' },
  });

  const vouchers: TallyVoucherEntry[] = entries.map((entry) => ({
    date: entry.entryDate,
    narration: entry.description,
    lines: entry.lines.map((line) => ({
      ledgerName: line.account.name,
      debit: Number(line.debit),
      credit: Number(line.credit),
    })),
  }));

  const xml = buildTallyXml({ companyName: organization.name, vouchers });

  return { success: true, xml, voucherCount: vouchers.length };
}

/** Records an audit-trail row for a generated export — no side effects beyond the log write. */
export async function logAccountingExport(
  organizationId: string,
  dateRange: TallyExportDateRange,
): Promise<void> {
  await prisma.accountingExportLog.create({
    data: {
      organizationId,
      provider: 'TALLY',
      dateRangeFrom: dateRange.from,
      dateRangeTo: dateRange.to,
      format: 'XML',
    },
  });
}
