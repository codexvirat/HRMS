import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { verifyRazorpayWebhookSignature } from './razorpay';

// Per Razorpay's documented webhook validation scheme, the signature is
// hex(HMAC-SHA256(rawBody, secret)) — reproduced here independently (not by
// importing the function under test) so the test actually proves the
// production code implements Razorpay's documented scheme, not just that it
// agrees with itself.
const TEST_SECRET = 'razorpay_test_webhook_secret';

function sign(payload: string, secret = TEST_SECRET): string {
  return createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

describe('verifyRazorpayWebhookSignature', () => {
  it('accepts a payload signed with the matching secret', () => {
    const payload = JSON.stringify({ event: 'payment_link.paid', payload: { id: 'plink_test' } });
    const signature = sign(payload);

    const result = verifyRazorpayWebhookSignature(payload, signature, TEST_SECRET);

    expect(result.success).toBe(true);
  });

  it('rejects a payload that was tampered with after signing', () => {
    const originalPayload = JSON.stringify({ event: 'payment_link.paid', amount: 1000 });
    const signature = sign(originalPayload);
    const tamperedPayload = JSON.stringify({ event: 'payment_link.paid', amount: 100000 });

    const result = verifyRazorpayWebhookSignature(tamperedPayload, signature, TEST_SECRET);

    expect(result.success).toBe(false);
  });

  it('rejects a signature produced with the wrong secret', () => {
    const payload = JSON.stringify({ event: 'payment_link.paid' });
    const signature = sign(payload, 'a-different-secret');

    const result = verifyRazorpayWebhookSignature(payload, signature, TEST_SECRET);

    expect(result.success).toBe(false);
  });

  it('rejects a non-hex signature without throwing', () => {
    const payload = JSON.stringify({ event: 'payment_link.paid' });
    expect(() =>
      verifyRazorpayWebhookSignature(payload, 'not-a-valid-hex-signature!!', TEST_SECRET),
    ).not.toThrow();
  });

  it('fails gracefully when the secret is not configured', () => {
    const payload = JSON.stringify({ event: 'payment_link.paid' });
    const result = verifyRazorpayWebhookSignature(payload, sign(payload), '');
    expect(result.success).toBe(false);
  });

  it('fails gracefully when the signature header is missing', () => {
    const payload = JSON.stringify({ event: 'payment_link.paid' });
    const result = verifyRazorpayWebhookSignature(payload, '', TEST_SECRET);
    expect(result.success).toBe(false);
  });
});
