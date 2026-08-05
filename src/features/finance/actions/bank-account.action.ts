'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { bankAccountSchema } from '../schemas/bank-account.schema';
import type { ActionResult } from './action-result';
import { ensureDefaultAccounts } from './journal.action';

/**
 * Each BankAccount gets its own dedicated (isSystem) GL account, created
 * alongside it, so its ledger/statement is independent of every other bank
 * account and of the generic system "Bank" fallback account. isSystem:true
 * keeps it out of the editable Chart of Accounts UI — it's managed only
 * through this bank-account CRUD.
 */
export async function createBankAccount(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  await ensureDefaultAccounts(organizationId);

  const parsed = bankAccountSchema.safeParse({
    name: formData.get('name'),
    bankName: formData.get('bankName'),
    accountNumber: formData.get('accountNumber'),
    openingBalance: formData.get('openingBalance') || 0,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const code = `BANK-${Date.now().toString(36).toUpperCase()}`;

  await prisma.$transaction(async (tx) => {
    const glAccount = await tx.chartOfAccount.create({
      data: {
        organizationId,
        code,
        name: `Bank: ${parsed.data.name}`,
        type: 'ASSET',
        isSystem: true,
      },
    });

    await tx.bankAccount.create({
      data: { organizationId, ...parsed.data, glAccountId: glAccount.id },
    });
  });

  revalidatePath('/finance/bank-accounts');
  return { success: true };
}

export async function deleteBankAccount(bankAccountId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const bankAccount = await prisma.bankAccount.findFirst({
    where: { id: bankAccountId, organizationId },
  });
  if (!bankAccount) {
    return { success: false, error: 'Bank account not found.' };
  }

  const inUse = await prisma.journalLine.count({ where: { accountId: bankAccount.glAccountId } });
  if (inUse > 0) {
    return {
      success: false,
      error: 'This bank account has ledger activity and cannot be deleted.',
    };
  }

  await prisma.$transaction([
    prisma.bankAccount.delete({ where: { id: bankAccountId } }),
    prisma.chartOfAccount.delete({ where: { id: bankAccount.glAccountId } }),
  ]);

  revalidatePath('/finance/bank-accounts');
  return { success: true };
}
