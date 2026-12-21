'use server';

import { prisma } from '@/core/infrastructure/db/prisma';
import type { FinancePaymentMethod } from '@/generated/prisma/client';
import { computeOrderTotals } from '@/features/pos/data/orders';

import { SYSTEM_ACCOUNT_CODES } from '../data/accounts';
import {
  ensureDefaultAccounts,
  getSystemAccountId,
  postJournalEntry,
  resolveMoneyAccountId,
} from './journal.action';

/**
 * Posts a single journal entry for a POS order once it becomes fully paid,
 * mirroring consumeForOrder()'s "hook into checkout once, at full payment"
 * pattern from Phase 6 (inventory/actions/consumption.action.ts). Sums every
 * PosPayment on the order grouped by method — a dine-in bill split
 * cash/card still posts one balanced entry with one debit line per method
 * actually used:
 *
 *   Debit  Cash / Card / UPI-or-Bank (per PosPayment method, summed)
 *   Credit Food & Beverage Revenue   order total minus tax
 *   Credit Tax Payable               order.taxAmount
 *
 * PosPaymentMethod (CASH/CARD/UPI/OTHER) has no BANK_TRANSFER value, unlike
 * FinancePaymentMethod — every POS method string is still a valid
 * FinancePaymentMethod value, so it's safe to pass straight through to
 * resolveMoneyAccountId().
 *
 * Deliberately never throws — a ledger-posting glitch shouldn't block a
 * completed sale any more than a stock-deduction glitch should; it just
 * leaves the sale unposted for accounting to reconcile by hand.
 */
export async function postPosSaleJournalEntry(
  orderId: string,
  organizationId: string,
): Promise<void> {
  try {
    const order = await prisma.posOrder.findFirst({
      where: { id: orderId, organizationId },
      include: { items: true, payments: true },
    });
    if (!order) return;

    const alreadyPosted = await prisma.journalEntry.findFirst({
      where: { organizationId, sourceType: 'POS_PAYMENT', sourceId: orderId },
      select: { id: true },
    });
    if (alreadyPosted) return;

    const totals = computeOrderTotals(order);
    if (totals.paid <= 0) return;

    await ensureDefaultAccounts(organizationId);

    const paidByMethod = new Map<string, number>();
    for (const payment of order.payments) {
      paidByMethod.set(
        payment.method,
        (paidByMethod.get(payment.method) ?? 0) + Number(payment.amount),
      );
    }

    const [revenueAccountId, taxPayableAccountId] = await Promise.all([
      getSystemAccountId(organizationId, SYSTEM_ACCOUNT_CODES.FOOD_BEVERAGE_REVENUE),
      getSystemAccountId(organizationId, SYSTEM_ACCOUNT_CODES.TAX_PAYABLE),
    ]);

    const resolvedDebits = await Promise.all(
      [...paidByMethod.entries()].map(async ([method, amount]) => ({
        accountId: await resolveMoneyAccountId(
          organizationId,
          method as FinancePaymentMethod,
          null,
        ),
        amount,
      })),
    );

    // Merge lines that resolved to the same GL account (e.g. CARD and UPI
    // both fall back to the generic Bank account) so the entry never carries
    // two debit lines against the same account.
    const mergedDebits = new Map<string, number>();
    for (const { accountId, amount } of resolvedDebits) {
      mergedDebits.set(accountId, (mergedDebits.get(accountId) ?? 0) + amount);
    }

    const taxAmount = Math.min(totals.taxAmount, totals.paid);
    const revenueAmount = totals.paid - taxAmount;

    await postJournalEntry({
      organizationId,
      // Offline bills sync late — book the sale on the day it was billed.
      entryDate: order.billedAt ?? new Date(),
      description: `POS sale settled — order ${orderId}`,
      sourceType: 'POS_PAYMENT',
      sourceId: orderId,
      lines: [
        ...[...mergedDebits.entries()].map(([accountId, debit]) => ({
          accountId,
          debit,
          credit: 0,
        })),
        { accountId: revenueAccountId, debit: 0, credit: revenueAmount },
        ...(taxAmount > 0 ? [{ accountId: taxPayableAccountId, debit: 0, credit: taxAmount }] : []),
      ],
    });
  } catch (error) {
    console.error('postPosSaleJournalEntry failed for order', orderId, error);
  }
}
