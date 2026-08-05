'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { SYSTEM_ACCOUNT_CODES } from '../data/accounts';
import { creditNoteSchema } from '../schemas/credit-note.schema';
import type { ActionResult } from './action-result';
import { ensureDefaultAccounts, getSystemAccountId, postJournalEntry } from './journal.action';

/**
 * Reversing-entry model, consistent with recordInvoicePayment()'s "revenue
 * recognized at payment time": a credit note reverses previously recognized
 * revenue and refunds cash out of the till —
 *   Debit  Room Revenue (invoice-linked) or Food & Beverage Revenue (POS-linked)
 *   Credit Cash
 * Refunds are modeled as cash out regardless of how the original payment was
 * received; a real system might track the original tender, but that's more
 * precision than this phase's credit-note flow needs. Exactly one of
 * invoiceId/posOrderId must be set — the schema already enforces the XOR,
 * this re-checks it since it's a business rule, not something the database
 * itself can constrain.
 */
export async function createCreditNote(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  await ensureDefaultAccounts(organizationId);

  const parsed = creditNoteSchema.safeParse({
    invoiceId: formData.get('invoiceId') || '',
    posOrderId: formData.get('posOrderId') || '',
    amount: formData.get('amount'),
    reason: formData.get('reason'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  if (Boolean(parsed.data.invoiceId) === Boolean(parsed.data.posOrderId)) {
    return { success: false, error: 'Select either an invoice or a POS order, not both.' };
  }

  let revenueAccountCode: string;
  if (parsed.data.invoiceId) {
    const invoice = await prisma.invoice.findFirst({
      where: { id: parsed.data.invoiceId, organizationId },
    });
    if (!invoice) return { success: false, error: 'Invoice not found.' };
    revenueAccountCode = SYSTEM_ACCOUNT_CODES.ROOM_REVENUE;
  } else {
    const order = await prisma.posOrder.findFirst({
      where: { id: parsed.data.posOrderId, organizationId },
    });
    if (!order) return { success: false, error: 'POS order not found.' };
    revenueAccountCode = SYSTEM_ACCOUNT_CODES.FOOD_BEVERAGE_REVENUE;
  }

  const creditNoteNumber = `CN-${Date.now().toString(36).toUpperCase()}`;

  await prisma.$transaction(async (tx) => {
    const [revenueAccountId, cashAccountId] = await Promise.all([
      getSystemAccountId(organizationId, revenueAccountCode, tx),
      getSystemAccountId(organizationId, SYSTEM_ACCOUNT_CODES.CASH, tx),
    ]);

    const entry = await postJournalEntry(
      {
        organizationId,
        entryDate: new Date(),
        description: `Credit note ${creditNoteNumber}: ${parsed.data.reason}`,
        sourceType: 'CREDIT_NOTE',
        lines: [
          { accountId: revenueAccountId, debit: parsed.data.amount, credit: 0 },
          { accountId: cashAccountId, debit: 0, credit: parsed.data.amount },
        ],
      },
      tx,
    );

    await tx.creditNote.create({
      data: {
        organizationId,
        creditNoteNumber,
        invoiceId: parsed.data.invoiceId || null,
        posOrderId: parsed.data.posOrderId || null,
        amount: parsed.data.amount,
        reason: parsed.data.reason,
        journalEntryId: entry.id,
      },
    });
  });

  revalidatePath('/finance/credit-notes');
  revalidatePath('/finance');
  return { success: true };
}
