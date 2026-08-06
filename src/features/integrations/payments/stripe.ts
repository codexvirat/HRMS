import Stripe from 'stripe';

import { env } from '@/lib/env';

// Thin wrapper around the official `stripe` SDK. No live key exists in this
// repo (see CRITICAL SCOPING note at the top of the Phase 11 spec) — every
// function here is written to be correct the moment STRIPE_SECRET_KEY is
// populated, and to fail gracefully (a typed result, never a thrown error
// at import time) when it isn't.

let cachedClient: Stripe | null = null;

/** Lazily constructs the Stripe client so this module can be imported even when STRIPE_SECRET_KEY is unset. */
function getStripeClient(): Stripe | null {
  if (!env.STRIPE_SECRET_KEY) return null;
  if (!cachedClient) {
    cachedClient = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return cachedClient;
}

export interface CreateStripeCheckoutSessionInput {
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  currency?: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CreateCheckoutSessionResult {
  success: boolean;
  error?: string;
  url?: string;
  providerReference?: string;
}

/**
 * Creates a Stripe Checkout Session (hosted payment page) for one invoice.
 * `amount` is a decimal major-unit value (e.g. 149.5 for $149.50) — Stripe's
 * API wants the smallest currency unit (cents), so it's multiplied and
 * rounded here rather than pushing that conversion onto every caller.
 */
export async function createStripeCheckoutSession(
  input: CreateStripeCheckoutSessionInput,
): Promise<CreateCheckoutSessionResult> {
  const stripe = getStripeClient();
  if (!stripe) {
    return { success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY is unset).' };
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          price_data: {
            currency: input.currency ?? 'usd',
            unit_amount: Math.round(input.amount * 100),
            product_data: { name: `Invoice ${input.invoiceNumber}` },
          },
          quantity: 1,
        },
      ],
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      metadata: { invoiceId: input.invoiceId },
    });

    if (!session.url) {
      return { success: false, error: 'Stripe did not return a checkout URL.' };
    }

    return { success: true, url: session.url, providerReference: session.id };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Stripe checkout session creation failed.',
    };
  }
}

export interface VerifyStripeWebhookResult {
  success: boolean;
  error?: string;
  event?: Stripe.Event;
}

/**
 * Verifies a Stripe webhook's signature via the SDK's own
 * `stripe.webhooks.constructEvent`, which recomputes the HMAC-SHA256 over
 * the *raw* (unparsed) request body using the webhook signing secret and
 * compares it to the `Stripe-Signature` header — this is Stripe's
 * documented verification scheme, not a bespoke reimplementation. Requires
 * the raw body string/Buffer, not a JSON-parsed object, or the signature
 * will never match.
 */
export function verifyStripeWebhookSignature(
  rawBody: string | Buffer,
  signature: string,
  secret: string,
): VerifyStripeWebhookResult {
  if (!secret) {
    return { success: false, error: 'Stripe webhook secret is not configured.' };
  }
  // constructEvent is pure HMAC verification and never calls Stripe's API,
  // so it doesn't need — and deliberately doesn't use — an API-key-bound
  // client. Using a dedicated throwaway instance here (rather than
  // getStripeClient(), which reads STRIPE_SECRET_KEY from env) keeps
  // signature verification independent of whether a live key happens to be
  // configured, and avoids pulling env access into a pure-logic code path.
  const stripe = new Stripe('sk_placeholder_unused_for_verification');
  try {
    const event = stripe.webhooks.constructEvent(rawBody, signature, secret);
    return { success: true, event };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Stripe signature verification failed.',
    };
  }
}
