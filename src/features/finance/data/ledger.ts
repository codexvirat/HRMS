import { prisma } from '@/core/infrastructure/db/prisma';

import { getAccountByCode, SYSTEM_ACCOUNT_CODES } from './accounts';
import { computeRunningBalance, type LedgerLineWithBalance } from './ledger-math';

export interface DateRange {
  from?: Date;
  to?: Date;
}

export interface AccountLedgerLine {
  id: string;
  entryId: string;
  entryDate: Date;
  description: string;
  sourceType: string;
  debit: number;
  credit: number;
}

export interface AccountLedger {
  account: { id: string; code: string; name: string; type: string } | null;
  lines: LedgerLineWithBalance<AccountLedgerLine>[];
}

/**
 * Every journal line for one account, oldest first, with a running balance
 * computed in the account's natural direction (see ledger-math.ts), seeded
 * from `openingBalance` (defaults to 0 — only BankAccount statements pass a
 * non-zero one, via their `openingBalance` column). A `dateRange` simply
 * filters which lines are shown; it does not itself carry a balance forward
 * from before `from`.
 */
export async function getAccountLedger(
  organizationId: string,
  accountId: string,
  dateRange: DateRange = {},
  openingBalance = 0,
): Promise<AccountLedger> {
  const account = await prisma.chartOfAccount.findFirst({
    where: { id: accountId, organizationId },
  });
  if (!account) {
    return { account: null, lines: [] };
  }

  const journalLines = await prisma.journalLine.findMany({
    where: {
      accountId,
      entry: {
        organizationId,
        entryDate: { gte: dateRange.from, lte: dateRange.to },
      },
    },
    include: { entry: true },
    orderBy: [{ entry: { entryDate: 'asc' } }, { entry: { createdAt: 'asc' } }],
  });

  const lines: AccountLedgerLine[] = journalLines.map((line) => ({
    id: line.id,
    entryId: line.entryId,
    entryDate: line.entry.entryDate,
    description: line.entry.description,
    sourceType: line.entry.sourceType,
    debit: Number(line.debit),
    credit: Number(line.credit),
  }));

  return {
    account: { id: account.id, code: account.code, name: account.name, type: account.type },
    lines: computeRunningBalance(lines, account.type, openingBalance),
  };
}

/** The Cash system account's ledger — a dedicated cash book view. */
export async function getCashBook(
  organizationId: string,
  dateRange: DateRange = {},
): Promise<AccountLedger> {
  const cashAccount = await getAccountByCode(organizationId, SYSTEM_ACCOUNT_CODES.CASH);
  if (!cashAccount) return { account: null, lines: [] };
  return getAccountLedger(organizationId, cashAccount.id, dateRange);
}

/** A specific BankAccount's ledger, resolved via its linked GL account. */
export async function getBankStatement(
  organizationId: string,
  bankAccountId: string,
  dateRange: DateRange = {},
): Promise<AccountLedger> {
  const bankAccount = await prisma.bankAccount.findFirst({
    where: { id: bankAccountId, organizationId },
  });
  if (!bankAccount) return { account: null, lines: [] };
  return getAccountLedger(
    organizationId,
    bankAccount.glAccountId,
    dateRange,
    Number(bankAccount.openingBalance),
  );
}

/** Every bank account's current balance (opening balance + ledger activity). */
export async function getBankBalances(
  organizationId: string,
): Promise<{ id: string; name: string; balance: number }[]> {
  const bankAccounts = await prisma.bankAccount.findMany({ where: { organizationId } });
  return Promise.all(
    bankAccounts.map(async (bankAccount) => {
      const ledger = await getAccountLedger(
        organizationId,
        bankAccount.glAccountId,
        {},
        Number(bankAccount.openingBalance),
      );
      const balance = ledger.lines.at(-1)?.runningBalance ?? Number(bankAccount.openingBalance);
      return { id: bankAccount.id, name: bankAccount.name, balance };
    }),
  );
}

/** The Cash system account's current balance. */
export async function getCashBalance(organizationId: string): Promise<number> {
  const cashBook = await getCashBook(organizationId);
  return cashBook.lines.at(-1)?.runningBalance ?? 0;
}
