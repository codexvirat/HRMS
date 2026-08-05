import { prisma } from '@/core/infrastructure/db/prisma';

import { SYSTEM_ACCOUNT_CODES } from './accounts';
import {
  aggregateGst,
  aggregateProfitAndLoss,
  type GstReport,
  type ProfitAndLoss,
} from './report-math';

export interface DateRange {
  from?: Date;
  to?: Date;
}

async function getLinesInRange(organizationId: string, dateRange: DateRange) {
  return prisma.journalLine.findMany({
    where: {
      entry: {
        organizationId,
        entryDate: { gte: dateRange.from, lte: dateRange.to },
      },
    },
    include: { account: { select: { id: true, name: true, code: true, type: true } } },
  });
}

export interface ProfitAndLossReport extends ProfitAndLoss {
  incomeByAccount: { accountId: string; name: string; amount: number }[];
  expenseByAccount: { accountId: string; name: string; amount: number }[];
}

export async function getProfitAndLoss(
  organizationId: string,
  dateRange: DateRange,
): Promise<ProfitAndLossReport> {
  const lines = await getLinesInRange(organizationId, dateRange);
  const accountNames = new Map(lines.map((line) => [line.account.id, line.account.name]));

  const result = aggregateProfitAndLoss(
    lines.map((line) => ({
      accountId: line.account.id,
      accountType: line.account.type,
      debit: Number(line.debit),
      credit: Number(line.credit),
    })),
  );

  return {
    ...result,
    incomeByAccount: result.income.map((a) => ({
      ...a,
      name: accountNames.get(a.accountId) ?? a.accountId,
    })),
    expenseByAccount: result.expense.map((a) => ({
      ...a,
      name: accountNames.get(a.accountId) ?? a.accountId,
    })),
  };
}

export async function getGstReport(
  organizationId: string,
  dateRange: DateRange,
): Promise<GstReport> {
  const lines = await getLinesInRange(organizationId, dateRange);
  return aggregateGst(
    lines.map((line) => ({
      accountCode: line.account.code,
      debit: Number(line.debit),
      credit: Number(line.credit),
    })),
    SYSTEM_ACCOUNT_CODES.TAX_PAYABLE,
    SYSTEM_ACCOUNT_CODES.INPUT_TAX_CREDIT,
  );
}
