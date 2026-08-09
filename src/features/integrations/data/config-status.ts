import { env } from '@/lib/env';
import { isS3Configured } from '@/core/infrastructure/storage/s3-client';

// Server-only booleans — never leak the underlying secret values to a
// client component, only whether each provider is configured. Every check
// here is a pure `Boolean(...)` over `src/lib/env.ts`, so it's safe to call
// from any server component without an extra request.

export function isStripeConfigured(): boolean {
  return Boolean(env.STRIPE_SECRET_KEY);
}

export function isStripeWebhookConfigured(): boolean {
  return Boolean(env.STRIPE_WEBHOOK_SECRET);
}

export function isRazorpayConfigured(): boolean {
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(env.WHATSAPP_CLOUD_API_TOKEN && env.WHATSAPP_CLOUD_API_PHONE_NUMBER_ID);
}

export function isEmailConfigured(): boolean {
  return Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL);
}

/** Tally export needs no external credentials — it's always available. */
export function isTallyConfigured(): boolean {
  return true;
}

/** Zoho Books requires an OAuth app + credentials this repo doesn't have. */
export function isZohoBooksConfigured(): boolean {
  return false;
}

export interface IntegrationStatusSummary {
  stripe: boolean;
  razorpay: boolean;
  whatsapp: boolean;
  email: boolean;
  tally: boolean;
  zohoBooks: boolean;
  s3: boolean;
}

export function getIntegrationStatusSummary(): IntegrationStatusSummary {
  return {
    stripe: isStripeConfigured(),
    razorpay: isRazorpayConfigured(),
    whatsapp: isWhatsAppConfigured(),
    email: isEmailConfigured(),
    tally: isTallyConfigured(),
    zohoBooks: isZohoBooksConfigured(),
    s3: isS3Configured(),
  };
}
