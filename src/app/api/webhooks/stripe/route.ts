import type { NextRequest } from 'next/server';

import {
  markPaymentLinkFailed,
  markPaymentLinkPaidAndRecordPayment,
} from '@/features/integrations/actions/payment-link.action';
import { verifyStripeWebhookSignature } from '@/features/integrations/payments/stripe';
import { fail, ok } from '@/lib/api-response';
import { env } from '@/lib/env';

/**
 * Stripe webhook receiver. Signature verification (see
 * verifyStripeWebhookSignature) requires the *raw* request body, so this
 * reads it with `request.text()` before any JSON parsing — parsing first
 * and re-stringifying would not reproduce the exact bytes Stripe signed.
 * On a bad/missing signature this returns 400 without touching the
 * database, exactly as the phase spec requires.
 */
export async function POST(request: NextRequest) {
  const signature = request.headers.get('stripe-signature');
  const rawBody = await request.text();

  if (!signature) {
    return fail('BAD_REQUEST', 'Missing Stripe-Signature header', undefined, 400);
  }
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return fail('NOT_CONFIGURED', 'Stripe webhook secret is not configured', undefined, 400);
  }

  const verification = verifyStripeWebhookSignature(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  if (!verification.success || !verification.event) {
    return fail(
      'INVALID_SIGNATURE',
      verification.error ?? 'Signature verification failed',
      undefined,
      400,
    );
  }

  const event = verification.event;

  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    const session = event.data.object;
    if (session.payment_status === 'paid') {
      const amount = (session.amount_total ?? 0) / 100;
      const result = await markPaymentLinkPaidAndRecordPayment(session.id, 'STRIPE', amount);
      if (!result.success) {
        return fail(
          'PROCESSING_FAILED',
          result.error ?? 'Failed to record payment',
          undefined,
          500,
        );
      }
    }
  } else if (
    event.type === 'checkout.session.expired' ||
    event.type === 'checkout.session.async_payment_failed'
  ) {
    const session = event.data.object;
    await markPaymentLinkFailed(session.id, 'STRIPE');
  }

  return ok({ received: true });
}
