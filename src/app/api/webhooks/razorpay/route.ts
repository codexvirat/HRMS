import type { NextRequest } from 'next/server';
import { z } from 'zod';

import {
  markPaymentLinkFailed,
  markPaymentLinkPaidAndRecordPayment,
} from '@/features/integrations/actions/payment-link.action';
import { verifyRazorpayWebhookSignature } from '@/features/integrations/payments/razorpay';
import { fail, ok } from '@/lib/api-response';
import { env } from '@/lib/env';

// Minimal shape of a Razorpay Payment Link webhook event — only the fields
// this handler actually reads. See
// https://razorpay.com/docs/webhooks/payloads/payment-links/ for the full
// documented payload; every other field is ignored rather than modeled.
const razorpayWebhookPayloadSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment_link: z
      .object({ entity: z.object({ id: z.string(), amount_paid: z.number().optional() }) })
      .optional(),
    payment: z
      .object({ entity: z.object({ id: z.string(), amount: z.number().optional() }) })
      .optional(),
  }),
});

/**
 * Razorpay webhook receiver. Signature verification needs the raw request
 * body (see verifyRazorpayWebhookSignature's doc comment for the exact
 * HMAC-SHA256 scheme), so it's read with `request.text()` before any JSON
 * parsing. On a bad/missing signature this returns 400 without touching the
 * database.
 */
export async function POST(request: NextRequest) {
  const signature = request.headers.get('x-razorpay-signature');
  const rawBody = await request.text();

  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    return fail('NOT_CONFIGURED', 'Razorpay webhook secret is not configured', undefined, 400);
  }

  const verification = verifyRazorpayWebhookSignature(
    rawBody,
    signature ?? '',
    env.RAZORPAY_WEBHOOK_SECRET,
  );
  if (!verification.success) {
    return fail(
      'INVALID_SIGNATURE',
      verification.error ?? 'Signature verification failed',
      undefined,
      400,
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return fail('BAD_REQUEST', 'Malformed JSON body', undefined, 400);
  }

  const parsed = razorpayWebhookPayloadSchema.safeParse(parsedBody);
  if (!parsed.success) {
    return fail('BAD_REQUEST', 'Unrecognized Razorpay webhook payload shape', undefined, 400);
  }

  const { event, payload } = parsed.data;
  const paymentLinkId = payload.payment_link?.entity.id;

  if (event === 'payment_link.paid' && paymentLinkId) {
    const amountPaise =
      payload.payment?.entity.amount ?? payload.payment_link?.entity.amount_paid ?? 0;
    const result = await markPaymentLinkPaidAndRecordPayment(
      paymentLinkId,
      'RAZORPAY',
      amountPaise / 100,
    );
    if (!result.success) {
      return fail('PROCESSING_FAILED', result.error ?? 'Failed to record payment', undefined, 500);
    }
  } else if (
    (event === 'payment_link.expired' || event === 'payment_link.cancelled') &&
    paymentLinkId
  ) {
    await markPaymentLinkFailed(paymentLinkId, 'RAZORPAY');
  }

  return ok({ received: true });
}
