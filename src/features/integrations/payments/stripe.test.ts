import Stripe from 'stripe';
import { describe, expect, it } from 'vitest';

import { verifyStripeWebhookSignature } from './stripe';

// Stripe's own SDK ships a documented test helper
// (`stripe.webhooks.generateTestHeaderString`) for producing a validly
// signed `Stripe-Signature` header without ever contacting Stripe's API —
// exactly what's needed to exercise `constructEvent`'s verification path
// with a known secret and no live key.
const TEST_SECRET = 'whsec_test_secret_1234567890';
const stripeForTestHelper = new Stripe('sk_test_unused');

function signedHeader(payload: string, secret = TEST_SECRET): string {
  return stripeForTestHelper.webhooks.generateTestHeaderString({ payload, secret });
}

describe('verifyStripeWebhookSignature', () => {
  it('accepts a payload signed with the matching secret', () => {
    const payload = JSON.stringify({ id: 'evt_test', type: 'checkout.session.completed' });
    const header = signedHeader(payload);

    const result = verifyStripeWebhookSignature(payload, header, TEST_SECRET);

    expect(result.success).toBe(true);
    expect(result.event?.type).toBe('checkout.session.completed');
  });

  it('rejects a payload that was tampered with after signing', () => {
    const originalPayload = JSON.stringify({ id: 'evt_test', type: 'checkout.session.completed' });
    const header = signedHeader(originalPayload);
    const tamperedPayload = JSON.stringify({ id: 'evt_test', type: 'checkout.session.expired' });

    const result = verifyStripeWebhookSignature(tamperedPayload, header, TEST_SECRET);

    expect(result.success).toBe(false);
  });

  it('rejects a signature produced with the wrong secret', () => {
    const payload = JSON.stringify({ id: 'evt_test', type: 'checkout.session.completed' });
    const header = signedHeader(payload, 'whsec_wrong_secret');

    const result = verifyStripeWebhookSignature(payload, header, TEST_SECRET);

    expect(result.success).toBe(false);
  });

  it('fails gracefully with no exception when the secret is not configured', () => {
    const payload = JSON.stringify({ id: 'evt_test' });
    expect(() => verifyStripeWebhookSignature(payload, 'sig', '')).not.toThrow();
    expect(verifyStripeWebhookSignature(payload, 'sig', '').success).toBe(false);
  });
});
