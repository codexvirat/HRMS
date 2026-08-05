import { prisma } from '@/core/infrastructure/db/prisma';
import type { AccountType } from '@/generated/prisma/client';

// Well-known codes for the accounts seeded by ensureDefaultAccounts() (see
// actions/journal.action.ts). Posting helpers look accounts up by code
// rather than name, so a renamed default account still resolves correctly.
export const SYSTEM_ACCOUNT_CODES = {
  CASH: '1000',
  BANK: '1010',
  ACCOUNTS_RECEIVABLE: '1100',
  ROOM_REVENUE: '4000',
  FOOD_BEVERAGE_REVENUE: '4100',
  TAX_PAYABLE: '2100',
  INPUT_TAX_CREDIT: '1200',
  GENERAL_EXPENSE: '5000',
} as const;

export const DEFAULT_ACCOUNTS: { code: string; name: string; type: AccountType }[] = [
  { code: SYSTEM_ACCOUNT_CODES.CASH, name: 'Cash', type: 'ASSET' },
  { code: SYSTEM_ACCOUNT_CODES.BANK, name: 'Bank', type: 'ASSET' },
  { code: SYSTEM_ACCOUNT_CODES.ACCOUNTS_RECEIVABLE, name: 'Accounts Receivable', type: 'ASSET' },
  { code: SYSTEM_ACCOUNT_CODES.ROOM_REVENUE, name: 'Room Revenue', type: 'INCOME' },
  {
    code: SYSTEM_ACCOUNT_CODES.FOOD_BEVERAGE_REVENUE,
    name: 'Food & Beverage Revenue',
    type: 'INCOME',
  },
  { code: SYSTEM_ACCOUNT_CODES.TAX_PAYABLE, name: 'Tax Payable', type: 'LIABILITY' },
  { code: SYSTEM_ACCOUNT_CODES.INPUT_TAX_CREDIT, name: 'Input Tax Credit', type: 'ASSET' },
  { code: SYSTEM_ACCOUNT_CODES.GENERAL_EXPENSE, name: 'General Expense', type: 'EXPENSE' },
];

export function getChartOfAccounts(organizationId: string) {
  return prisma.chartOfAccount.findMany({
    where: { organizationId },
    orderBy: { code: 'asc' },
  });
}

export function getAccountByCode(organizationId: string, code: string) {
  return prisma.chartOfAccount.findFirst({ where: { organizationId, code } });
}

export function getExpenseAccounts(organizationId: string) {
  return prisma.chartOfAccount.findMany({
    where: { organizationId, type: 'EXPENSE' },
    orderBy: { name: 'asc' },
  });
}
