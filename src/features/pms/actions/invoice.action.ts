'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { recordInvoicePayment } from '@/features/finance/actions/invoice-payment.action';
import { invoicePaymentSchema } from '@/features/finance/schemas/invoice-payment.schema';

import type { ActionResult } from './action-result';

/**
 * PMS-side wrapper around Finance's recordInvoicePayment(): does the
 * PMS-scoped lookup/guard (does this invoice belong to a reservation in the
 * caller's org) and revalidates the PMS pages that display it, but delegates
 * every bit of the actual accounting (validating the remaining balance,
 * posting the journal entry, flipping the invoice to PAID) to the finance
 * feature — mirroring how checkout.action.ts hands stock deduction off to
 * consumeForOrder() instead of duplicating it.
 */
export async function recordReservationInvoicePayment(
  invoiceId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = invoicePaymentSchema.safeParse({
    amount: formData.get('amount'),
    method: formData.get('method'),
    bankAccountId: formData.get('bankAccountId') || '',
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, organizationId },
    select: { id: true, reservationId: true },
  });
  if (!invoice) {
    return { success: false, error: 'Invoice not found.' };
  }

  const result = await recordInvoicePayment(organizationId, invoiceId, {
    amount: parsed.data.amount,
    method: parsed.data.method,
    bankAccountId: parsed.data.bankAccountId || null,
  });
  if (!result.success) {
    return result;
  }

  revalidatePath(`/pms/reservations/${invoice.reservationId}`);
  revalidatePath('/pms/reservations');
  revalidatePath('/finance');
  revalidatePath('/dashboard');
  return { success: true };
}
