'use server';

import { prisma } from '@/core/infrastructure/db/prisma';
import type { FinancePaymentMethod, JournalSourceType, Prisma } from '@/generated/prisma/client';

import { DEFAULT_ACCOUNTS, SYSTEM_ACCOUNT_CODES } from '../data/accounts';
import { assertBalanced, type JournalLineInput } from '../data/journal-math';

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * Idempotently seeds the fixed set of system accounts a fresh organization
 * needs before any posting helper can run (Cash, Bank, Accounts Receivable,
 * Room/F&B Revenue, Tax Payable, Input Tax Credit, General Expense). Safe to
 * call on every finance page load / before every post — createMany with
 * skipDuplicates makes it a no-op once the accounts already exist, so there's
 * no separate "has this org been seeded" flag to maintain.
 */
export async function ensureDefaultAccounts(
  organizationId: string,
  db: Db = prisma,
): Promise<void> {
  await db.chartOfAccount.createMany({
    data: DEFAULT_ACCOUNTS.map((account) => ({ organizationId, ...account, isSystem: true })),
    skipDuplicates: true,
  });
}

export async function getSystemAccountId(
  organizationId: string,
  code: string,
  db: Db = prisma,
): Promise<string> {
  const account = await db.chartOfAccount.findFirst({ where: { organizationId, code } });
  if (!account) {
    throw new Error(`System account ${code} is missing for this organization.`);
  }
  return account.id;
}

/**
 * Resolves which ledger account a payment/expense of a given method should
 * hit: an explicitly selected BankAccount's GL account when one is provided,
 * otherwise the CASH system account for cash and the generic BANK system
 * account for every other method (CARD/UPI/BANK_TRANSFER/OTHER). This is a
 * simplification — a real chart of accounts might have one GL account per
 * card processor — but it keeps every posting helper consistent without
 * forcing a bank account to be selected for every card/UPI transaction.
 */
export async function resolveMoneyAccountId(
  organizationId: string,
  method: FinancePaymentMethod,
  bankAccountId: string | null | undefined,
  db: Db = prisma,
): Promise<string> {
  if (bankAccountId) {
    const bankAccount = await db.bankAccount.findFirst({
      where: { id: bankAccountId, organizationId },
    });
    if (bankAccount) return bankAccount.glAccountId;
  }
  if (method === 'CASH') {
    return getSystemAccountId(organizationId, SYSTEM_ACCOUNT_CODES.CASH, db);
  }
  return getSystemAccountId(organizationId, SYSTEM_ACCOUNT_CODES.BANK, db);
}

export interface PostJournalEntryInput {
  organizationId: string;
  entryDate: Date;
  description: string;
  sourceType: JournalSourceType;
  sourceId?: string | null;
  lines: JournalLineInput[];
}

/**
 * The single place every other posting action (invoice payments, POS sales,
 * expenses, credit notes) writes a JournalEntry through. Validates the
 * double-entry invariant (assertBalanced) before touching the database, then
 * writes the entry and its lines as one nested create. Accepts an optional
 * `db` (an interactive-transaction client) so callers can compose this with
 * their own writes — e.g. creating the InvoicePayment row and posting its
 * journal entry — atomically.
 */
export async function postJournalEntry(
  input: PostJournalEntryInput,
  db: Db = prisma,
): Promise<{ id: string }> {
  assertBalanced(input.lines);

  const entry = await db.journalEntry.create({
    data: {
      organizationId: input.organizationId,
      entryDate: input.entryDate,
      description: input.description,
      sourceType: input.sourceType,
      sourceId: input.sourceId ?? null,
      lines: {
        create: input.lines.map((line) => ({
          accountId: line.accountId,
          debit: line.debit,
          credit: line.credit,
        })),
      },
    },
  });

  return { id: entry.id };
}
