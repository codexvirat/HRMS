'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { SYSTEM_ACCOUNT_CODES } from '../data/accounts';
import { expenseSchema } from '../schemas/expense.schema';
import type { ActionResult } from './action-result';
import {
  ensureDefaultAccounts,
  getSystemAccountId,
  postJournalEntry,
  resolveMoneyAccountId,
} from './journal.action';

export interface CreateExpenseResult extends ActionResult {
  expenseId?: string;
}

/**
 * Posts:
 *   Debit  the chosen category Expense account   the net expense amount
 *   Debit  Input Tax Credit                       taxAmount (reclaimable)
 *   Credit Cash / Bank                             amount + taxAmount
 * Expense rows are treated as immutable once created (no edit/delete here),
 * matching the JournalEntry audit-trail rule — a wrong expense is corrected
 * with a new entry, not a mutation of history.
 */
export async function createExpense(
  _prev: CreateExpenseResult | null,
  formData: FormData,
): Promise<CreateExpenseResult> {
  const organizationId = await requireActiveOrganizationId();
  await ensureDefaultAccounts(organizationId);

  const parsed = expenseSchema.safeParse({
    categoryAccountId: formData.get('categoryAccountId'),
    supplierId: formData.get('supplierId') || '',
    description: formData.get('description'),
    amount: formData.get('amount'),
    taxRateId: formData.get('taxRateId') || '',
    taxAmount: formData.get('taxAmount') || 0,
    method: formData.get('method'),
    bankAccountId: formData.get('bankAccountId') || '',
    expenseDate: formData.get('expenseDate'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const categoryAccount = await prisma.chartOfAccount.findFirst({
    where: { id: parsed.data.categoryAccountId, organizationId, type: 'EXPENSE' },
  });
  if (!categoryAccount) {
    return { success: false, error: 'Expense category not found.' };
  }
  if (parsed.data.supplierId) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: parsed.data.supplierId, organizationId },
    });
    if (!supplier) return { success: false, error: 'Supplier not found.' };
  }
  if (parsed.data.bankAccountId) {
    const bankAccount = await prisma.bankAccount.findFirst({
      where: { id: parsed.data.bankAccountId, organizationId },
    });
    if (!bankAccount) return { success: false, error: 'Bank account not found.' };
  }

  const totalOutflow = parsed.data.amount + parsed.data.taxAmount;
  const expenseDate = new Date(parsed.data.expenseDate);

  const expense = await prisma.$transaction(async (tx) => {
    const [moneyAccountId, inputTaxCreditAccountId] = await Promise.all([
      resolveMoneyAccountId(
        organizationId,
        parsed.data.method,
        parsed.data.bankAccountId || null,
        tx,
      ),
      getSystemAccountId(organizationId, SYSTEM_ACCOUNT_CODES.INPUT_TAX_CREDIT, tx),
    ]);

    const entry = await postJournalEntry(
      {
        organizationId,
        entryDate: expenseDate,
        description: `Expense: ${parsed.data.description}`,
        sourceType: 'EXPENSE',
        lines: [
          { accountId: categoryAccount.id, debit: parsed.data.amount, credit: 0 },
          ...(parsed.data.taxAmount > 0
            ? [{ accountId: inputTaxCreditAccountId, debit: parsed.data.taxAmount, credit: 0 }]
            : []),
          { accountId: moneyAccountId, debit: 0, credit: totalOutflow },
        ],
      },
      tx,
    );

    return tx.expense.create({
      data: {
        organizationId,
        categoryAccountId: parsed.data.categoryAccountId,
        supplierId: parsed.data.supplierId || null,
        description: parsed.data.description,
        amount: parsed.data.amount,
        taxRateId: parsed.data.taxRateId || null,
        taxAmount: parsed.data.taxAmount,
        method: parsed.data.method,
        bankAccountId: parsed.data.bankAccountId || null,
        expenseDate,
        journalEntryId: entry.id,
      },
    });
  });

  revalidatePath('/finance/expenses');
  revalidatePath('/finance');
  return { success: true, expenseId: expense.id };
}
