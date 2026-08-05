'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { consumeForOrder } from '@/features/inventory/actions/consumption.action';
import { postPosSaleJournalEntry } from '@/features/finance/actions/pos-sale.action';
import { upsertCustomerFromContact } from '@/features/crm/actions/customer-sync.action';
import { computePosLoyaltyPoints } from '@/features/crm/data/loyalty-points';

import { computeOrderTotals } from '../data/orders';
import { checkoutAdjustmentsSchema, paymentSchema } from '../schemas/checkout.schema';
import type { ActionResult } from './action-result';

export async function applyCheckoutAdjustments(
  orderId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = checkoutAdjustmentsSchema.safeParse({
    discountAmount: formData.get('discountAmount') || 0,
    tipAmount: formData.get('tipAmount') || 0,
    taxAmount: formData.get('taxAmount') || 0,
  });
  if (!parsed.success) {
    return { success: false, error: 'Please fix the errors below.' };
  }

  const order = await prisma.posOrder.findFirst({ where: { id: orderId, organizationId } });
  if (!order || order.status !== 'OPEN') {
    return { success: false, error: 'Order not found or already closed.' };
  }

  await prisma.posOrder.update({
    where: { id: orderId },
    data: {
      discountAmount: parsed.data.discountAmount,
      tipAmount: parsed.data.tipAmount,
      taxAmount: parsed.data.taxAmount,
    },
  });

  revalidatePath(`/pos/orders/${orderId}`);
  return { success: true };
}

export async function recordPayment(
  orderId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = paymentSchema.safeParse({
    method: formData.get('method'),
    amount: formData.get('amount'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const order = await prisma.posOrder.findFirst({
    where: { id: orderId, organizationId },
    include: { items: true, payments: true, tables: true },
  });
  if (!order || order.status !== 'OPEN') {
    return { success: false, error: 'Order not found or already closed.' };
  }

  const totals = computeOrderTotals(order);
  if (parsed.data.amount > totals.balance + 0.01) {
    return {
      success: false,
      error: `Amount exceeds the remaining balance of $${totals.balance.toFixed(2)}.`,
      fieldErrors: { amount: ['Exceeds remaining balance.'] },
    };
  }

  const willBeFullyPaid = totals.balance - parsed.data.amount <= 0.01;

  await prisma.$transaction([
    prisma.posPayment.create({
      data: {
        organizationId,
        orderId,
        method: parsed.data.method,
        amount: parsed.data.amount,
      },
    }),
    ...(willBeFullyPaid
      ? [
          prisma.posOrder.update({
            where: { id: orderId },
            data: { status: 'PAID' as const, closedAt: new Date() },
          }),
          ...(order.tables.length > 0
            ? [
                prisma.posTable.updateMany({
                  where: { id: { in: order.tables.map((t) => t.tableId) } },
                  data: { status: 'AVAILABLE' as const },
                }),
              ]
            : []),
        ]
      : []),
  ]);

  if (willBeFullyPaid) {
    // Best-effort: recipe-based stock deduction never blocks a completed
    // sale (see consumeForOrder's doc comment).
    await consumeForOrder(orderId, organizationId);
    // Best-effort: ledger posting never blocks a completed sale either
    // (see postPosSaleJournalEntry's doc comment).
    await postPosSaleJournalEntry(orderId, organizationId);
    // Best-effort: feeds the CRM Customer record (org-wide, phone-keyed) so
    // a restaurant visit counts toward loyalty/spend history the same way
    // a PMS checkout does — see upsertCustomerFromContact's doc comment for
    // why this exists alongside, rather than instead of, PMS's
    // Guest.loyaltyPoints. Only fires when the order actually captured a
    // phone number; walk-in orders with no contact info stay untracked.
    if (order.customerPhone) {
      await upsertCustomerFromContact(organizationId, {
        phone: order.customerPhone,
        name: order.customerName,
        spendDelta: totals.total,
        pointsDelta: computePosLoyaltyPoints(totals.total),
      });
    }
  }

  revalidatePath(`/pos/orders/${orderId}`);
  revalidatePath('/pos/orders');
  revalidatePath('/pos/tables');
  revalidatePath('/dashboard');
  revalidatePath('/finance');
  return { success: true };
}
