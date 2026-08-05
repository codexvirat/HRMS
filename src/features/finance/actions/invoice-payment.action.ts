'use server';

import { prisma } from '@/core/infrastructure/db/prisma';
import type { FinancePaymentMethod } from '@/generated/prisma/client';

import { SYSTEM_ACCOUNT_CODES } from '../data/accounts';
import { splitTaxProportional } from '../data/journal-math';
import type { ActionResult } from './action-result';
import {
  ensureDefaultAccounts,
  getSystemAccountId,
  postJournalEntry,
  resolveMoneyAccountId,
} from './journal.action';

export interface RecordInvoicePaymentInput {
  amount: number;
  method: FinancePaymentMethod;
  bankAccountId?: string | null;
}

export interface RecordInvoicePaymentResult extends ActionResult {
  invoicePaymentId?: string;
}

/**
 * Revenue-recognition model (a real judgment call, documented here rather
 * than in five different callers): a PMS Invoice created at checkout (see
 * pms/actions/reservation.action.ts checkOutReservation) is just a billing
 * document — it doesn't touch the ledger. Revenue is only recognized when
 * money is actually received, so each InvoicePayment posts:
 *
 *   Debit  Cash / Bank      the money account for the chosen method
 *   Credit Room Revenue     this payment's share of the invoice subtotal
 *   Credit Tax Payable      this payment's share of the invoice tax
 *
 * split proportionally via splitTaxProportional() so a partial payment
 * recognizes revenue and tax in the same ratio as the full bill, instead of
 * dumping all the tax onto whichever payment happens to be recorded first.
 *
 * This is the finance-side half of the flow — PMS-specific lookups/guards
 * (does the invoice belong to this org's reservation, etc.) live in
 * pms/actions/invoice.action.ts, which calls straight through to this
 * function rather than duplicating any of the accounting.
 */
export async function recordInvoicePayment(
  organizationId: string,
  invoiceId: string,
  input: RecordInvoicePaymentInput,
): Promise<RecordInvoicePaymentResult> {
  await ensureDefaultAccounts(organizationId);

  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, organizationId },
    include: { payments: true },
  });
  if (!invoice) {
    return { success: false, error: 'Invoice not found.' };
  }
  if (invoice.status === 'CANCELLED') {
    return { success: false, error: 'This invoice has been cancelled.' };
  }
  if (invoice.status === 'PAID') {
    return { success: false, error: 'This invoice is already fully paid.' };
  }

  const total = Number(invoice.total);
  const alreadyPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const remaining = Math.max(0, total - alreadyPaid);

  if (input.amount > remaining + 0.01) {
    return {
      success: false,
      error: `Amount exceeds the remaining balance of $${remaining.toFixed(2)}.`,
      fieldErrors: { amount: ['Exceeds remaining balance.'] },
    };
  }

  const willBeFullyPaid = remaining - input.amount <= 0.01;
  const { revenueShare, taxShare } = splitTaxProportional(
    input.amount,
    Number(invoice.taxTotal),
    total,
  );

  const payment = await prisma.$transaction(async (tx) => {
    const [moneyAccountId, revenueAccountId, taxPayableAccountId] = await Promise.all([
      resolveMoneyAccountId(organizationId, input.method, input.bankAccountId, tx),
      getSystemAccountId(organizationId, SYSTEM_ACCOUNT_CODES.ROOM_REVENUE, tx),
      getSystemAccountId(organizationId, SYSTEM_ACCOUNT_CODES.TAX_PAYABLE, tx),
    ]);

    const entry = await postJournalEntry(
      {
        organizationId,
        entryDate: new Date(),
        description: `Payment received for invoice ${invoice.invoiceNumber}`,
        sourceType: 'PMS_INVOICE_PAYMENT',
        sourceId: invoice.id,
        lines: [
          { accountId: moneyAccountId, debit: input.amount, credit: 0 },
          { accountId: revenueAccountId, debit: 0, credit: revenueShare },
          ...(taxShare > 0 ? [{ accountId: taxPayableAccountId, debit: 0, credit: taxShare }] : []),
        ],
      },
      tx,
    );

    const created = await tx.invoicePayment.create({
      data: {
        organizationId,
        invoiceId,
        amount: input.amount,
        method: input.method,
        journalEntryId: entry.id,
      },
    });

    if (willBeFullyPaid) {
      await tx.invoice.update({ where: { id: invoiceId }, data: { status: 'PAID' } });
    }

    return created;
  });

  return { success: true, invoicePaymentId: payment.id };
}
