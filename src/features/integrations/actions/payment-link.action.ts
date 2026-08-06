'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { recordInvoicePayment } from '@/features/finance/actions/invoice-payment.action';
import type { PaymentProvider } from '@/generated/prisma/client';
import { env } from '@/lib/env';

import { createRazorpayPaymentLink } from '../payments/razorpay';
import { createStripeCheckoutSession } from '../payments/stripe';
import type { ActionResult } from './action-result';

export interface CreatePaymentLinkResult extends ActionResult {
  url?: string;
}

/**
 * Creates a hosted payment link for one invoice via the requested gateway
 * and persists a PENDING PaymentLink row. A fresh link is created on every
 * call rather than reusing a still-PENDING one, mirroring how a cashier
 * might reissue a link if a guest's first attempt stalled — old PENDING
 * rows are just left as history, no cleanup needed.
 */
export async function createPaymentLink(
  invoiceId: string,
  provider: PaymentProvider,
): Promise<CreatePaymentLinkResult> {
  const organizationId = await requireActiveOrganizationId();

  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, organizationId },
    include: { reservation: { include: { guest: true } } },
  });
  if (!invoice) {
    return { success: false, error: 'Invoice not found.' };
  }
  if (invoice.status === 'PAID') {
    return { success: false, error: 'This invoice is already fully paid.' };
  }
  if (invoice.status === 'CANCELLED') {
    return { success: false, error: 'This invoice has been cancelled.' };
  }

  const amount = Number(invoice.total);
  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');

  const gatewayResult =
    provider === 'STRIPE'
      ? await createStripeCheckoutSession({
          invoiceId,
          invoiceNumber: invoice.invoiceNumber,
          amount,
          successUrl: `${appUrl}/integrations/payments?paid=stripe`,
          cancelUrl: `${appUrl}/integrations/payments?cancelled=stripe`,
        })
      : await createRazorpayPaymentLink({
          invoiceId,
          invoiceNumber: invoice.invoiceNumber,
          amount,
          callbackUrl: `${appUrl}/integrations/payments?paid=razorpay`,
          customer: {
            name: invoice.reservation.guest.name,
            email: invoice.reservation.guest.email ?? undefined,
            contact: invoice.reservation.guest.phone ?? undefined,
          },
        });

  if (!gatewayResult.success || !gatewayResult.url || !gatewayResult.providerReference) {
    return {
      success: false,
      error: gatewayResult.error ?? 'The payment gateway did not return a checkout URL.',
    };
  }

  await prisma.paymentLink.create({
    data: {
      organizationId,
      invoiceId,
      provider,
      providerReference: gatewayResult.providerReference,
      amount,
      url: gatewayResult.url,
      status: 'PENDING',
    },
  });

  revalidatePath('/integrations/payments');
  return { success: true, url: gatewayResult.url };
}

/**
 * Shared "a gateway confirmed this payment link is paid" path for both
 * webhook routes — marks the PaymentLink PAID and calls straight through to
 * Finance's recordInvoicePayment() (the same function the manual
 * cash/card-at-desk flow uses) rather than duplicating any ledger-posting
 * logic. Idempotent: if the link is already PAID (a webhook retry, which
 * every provider does), this is a no-op success rather than a double
 * posting.
 */
export async function markPaymentLinkPaidAndRecordPayment(
  providerReference: string,
  provider: PaymentProvider,
  amount: number,
): Promise<{ success: boolean; error?: string }> {
  const paymentLink = await prisma.paymentLink.findFirst({
    where: { provider, providerReference },
  });
  if (!paymentLink) {
    return { success: false, error: `No PaymentLink found for reference ${providerReference}.` };
  }
  if (paymentLink.status === 'PAID') {
    return { success: true };
  }

  const result = await recordInvoicePayment(paymentLink.organizationId, paymentLink.invoiceId, {
    amount,
    method: 'ONLINE',
  });
  if (!result.success) {
    return { success: false, error: result.error };
  }

  await prisma.paymentLink.update({
    where: { id: paymentLink.id },
    data: { status: 'PAID', paidAt: new Date() },
  });

  revalidatePath('/integrations/payments');
  revalidatePath('/finance');
  revalidatePath('/dashboard');
  return { success: true };
}

/** Marks a PaymentLink FAILED — used when a gateway reports a failed/expired attempt rather than a success. */
export async function markPaymentLinkFailed(
  providerReference: string,
  provider: PaymentProvider,
): Promise<void> {
  await prisma.paymentLink
    .updateMany({
      where: { provider, providerReference, status: 'PENDING' },
      data: { status: 'FAILED' },
    })
    .catch(() => undefined);
}
