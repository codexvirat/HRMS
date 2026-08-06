import { createHmac, timingSafeEqual } from 'node:crypto';

import Razorpay from 'razorpay';

import { env } from '@/lib/env';

// Thin wrapper around the official `razorpay` SDK. Same no-live-key posture
// as payments/stripe.ts: every function fails gracefully with a typed
// result rather than throwing when RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET are
// unset.

let cachedClient: Razorpay | null = null;

function getRazorpayClient(): Razorpay | null {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return null;
  if (!cachedClient) {
    cachedClient = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }
  return cachedClient;
}

export interface CreateRazorpayPaymentLinkInput {
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  currency?: string;
  callbackUrl: string;
  /** Optional — Razorpay's SDK types require a `customer` object on every Payment Link, even when every field within it is optional. */
  customer?: { name?: string; email?: string; contact?: string };
}

export interface CreateCheckoutSessionResult {
  success: boolean;
  error?: string;
  url?: string;
  providerReference?: string;
}

/**
 * Creates a Razorpay Payment Link — chosen over the lower-level Orders API
 * because it returns a hosted `short_url` directly (what
 * createPaymentLink() needs to hand back to the browser), matching how
 * createStripeCheckoutSession() also returns a ready-to-redirect-to URL
 * rather than requiring the frontend to embed Razorpay's Checkout.js.
 * `amount` is a decimal major-unit value; Razorpay wants the smallest
 * currency subunit (e.g. paise for INR), so it's multiplied and rounded
 * here.
 */
export async function createRazorpayPaymentLink(
  input: CreateRazorpayPaymentLinkInput,
): Promise<CreateCheckoutSessionResult> {
  const razorpay = getRazorpayClient();
  if (!razorpay) {
    return {
      success: false,
      error: 'Razorpay is not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are unset).',
    };
  }

  try {
    const paymentLink = await razorpay.paymentLink.create({
      amount: Math.round(input.amount * 100),
      currency: input.currency ?? 'INR',
      description: `Invoice ${input.invoiceNumber}`,
      reference_id: input.invoiceId,
      callback_url: input.callbackUrl,
      callback_method: 'get',
      customer: input.customer ?? {},
    });

    return { success: true, url: paymentLink.short_url, providerReference: paymentLink.id };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Razorpay payment link creation failed.',
    };
  }
}

export interface VerifyRazorpaySignatureResult {
  success: boolean;
  error?: string;
}

/**
 * Verifies a Razorpay webhook per their documented scheme (see
 * https://razorpay.com/docs/webhooks/validate-test/ — "Validate webhooks"):
 * the `X-Razorpay-Signature` header must equal hex(HMAC-SHA256(rawBody,
 * webhookSecret)). Implemented directly with node:crypto (rather than via
 * the SDK's `Razorpay.validateWebhookSignature`, which does the same HMAC
 * comparison internally) so this stays a small, pure, independently
 * testable function with no SDK/network dependency — and compared with
 * `timingSafeEqual` rather than `===` to avoid a timing side-channel.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string,
): VerifyRazorpaySignatureResult {
  if (!secret) {
    return { success: false, error: 'Razorpay webhook secret is not configured.' };
  }
  if (!signature) {
    return { success: false, error: 'Missing X-Razorpay-Signature header.' };
  }

  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');

  const expectedBuffer = Buffer.from(expected, 'hex');
  const actualBuffer = Buffer.from(signature, 'hex');
  if (
    expectedBuffer.length !== actualBuffer.length ||
    !timingSafeEqual(expectedBuffer, actualBuffer)
  ) {
    return { success: false, error: 'Signature mismatch.' };
  }

  return { success: true };
}
