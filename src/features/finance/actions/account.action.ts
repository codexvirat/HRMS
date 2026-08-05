'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { chartOfAccountSchema } from '../schemas/account.schema';
import type { ActionResult } from './action-result';
import { ensureDefaultAccounts } from './journal.action';

export async function createChartOfAccount(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  await ensureDefaultAccounts(organizationId);

  const parsed = chartOfAccountSchema.safeParse({
    code: formData.get('code'),
    name: formData.get('name'),
    type: formData.get('type'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.chartOfAccount.findFirst({
    where: { organizationId, code: parsed.data.code },
  });
  if (existing) {
    return { success: false, error: 'An account with this code already exists.' };
  }

  await prisma.chartOfAccount.create({
    data: { organizationId, ...parsed.data, isSystem: false },
  });

  revalidatePath('/finance/accounts');
  return { success: true };
}

export async function updateChartOfAccount(
  accountId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const account = await prisma.chartOfAccount.findFirst({
    where: { id: accountId, organizationId },
  });
  if (!account) {
    return { success: false, error: 'Account not found.' };
  }
  if (account.isSystem) {
    return { success: false, error: 'System accounts cannot be edited.' };
  }

  const parsed = chartOfAccountSchema.safeParse({
    code: formData.get('code'),
    name: formData.get('name'),
    type: formData.get('type'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const codeClash = await prisma.chartOfAccount.findFirst({
    where: { organizationId, code: parsed.data.code, id: { not: accountId } },
  });
  if (codeClash) {
    return { success: false, error: 'An account with this code already exists.' };
  }

  await prisma.chartOfAccount.update({ where: { id: accountId }, data: parsed.data });
  revalidatePath('/finance/accounts');
  return { success: true };
}

export async function deleteChartOfAccount(accountId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const account = await prisma.chartOfAccount.findFirst({
    where: { id: accountId, organizationId },
  });
  if (!account) {
    return { success: false, error: 'Account not found.' };
  }
  if (account.isSystem) {
    return { success: false, error: 'System accounts cannot be deleted.' };
  }

  const inUse = await prisma.journalLine.count({ where: { accountId } });
  if (inUse > 0) {
    return { success: false, error: 'This account has journal activity and cannot be deleted.' };
  }

  await prisma.chartOfAccount.delete({ where: { id: accountId } });
  revalidatePath('/finance/accounts');
  return { success: true };
}
