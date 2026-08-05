// Thin composition over finance's own reporting/expense helpers — this
// phase does not re-implement P&L or GST math (see report-math.ts in
// finance for that), it only adds the expense-by-category breakdown that
// finance's expenses page doesn't already aggregate, and re-exposes GST
// under a "tax report" name for the /reports/tax page.

import { getExpenses } from '@/features/finance/data/expenses';
import {
  getGstReport,
  getProfitAndLoss,
  type DateRange,
  type ProfitAndLossReport,
} from '@/features/finance/data/reports';
import type { GstReport } from '@/features/finance/data/report-math';

export type { DateRange };

export interface ExpenseCategoryTotal {
  accountId: string;
  accountName: string;
  amount: number;
}

export interface FinancialReport {
  pnl: ProfitAndLossReport;
  expensesByCategory: ExpenseCategoryTotal[];
}

export async function getFinancialReport(
  organizationId: string,
  dateRange: DateRange,
): Promise<FinancialReport> {
  const [pnl, expenses] = await Promise.all([
    getProfitAndLoss(organizationId, dateRange),
    getExpenses(organizationId),
  ]);

  const inRange = expenses.filter(
    (expense) =>
      (!dateRange.from || expense.expenseDate >= dateRange.from) &&
      (!dateRange.to || expense.expenseDate <= dateRange.to),
  );

  const byCategory = new Map<string, { name: string; amount: number }>();
  for (const expense of inRange) {
    const entry = byCategory.get(expense.categoryAccountId) ?? {
      name: expense.categoryAccount.name,
      amount: 0,
    };
    entry.amount += Number(expense.amount);
    byCategory.set(expense.categoryAccountId, entry);
  }

  return {
    pnl,
    expensesByCategory: [...byCategory.entries()]
      .map(([accountId, v]) => ({ accountId, accountName: v.name, amount: v.amount }))
      .sort((a, b) => b.amount - a.amount),
  };
}

/** GST report, presented under Reports > Tax — literally finance's own GST engine, no second implementation. */
export async function getTaxReport(
  organizationId: string,
  dateRange: DateRange,
): Promise<GstReport> {
  return getGstReport(organizationId, dateRange);
}
