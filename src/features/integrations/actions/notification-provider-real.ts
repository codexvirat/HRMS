// Real NotificationProvider backing for CRM campaigns (see
// src/features/crm/infrastructure/notification-provider.ts for the
// interface this implements). Two providers, chosen because both expose a
// simple, well-documented plain REST API — no SDK dependency needed:
//
//  - WhatsApp: Meta's WhatsApp Cloud API. Documented REST API understanding
//    (not verified against a live account, since none exists in this repo):
//    POST https://graph.facebook.com/v21.0/{PHONE_NUMBER_ID}/messages
//    Authorization: Bearer {ACCESS_TOKEN}
//    Body: { messaging_product: "whatsapp", to, type: "text", text: { body } }
//    https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages
//
//  - Email: Resend's REST API. Documented REST API understanding:
//    POST https://api.resend.com/emails
//    Authorization: Bearer {RESEND_API_KEY}
//    Body: { from, to, subject, text }
//    https://resend.com/docs/api-reference/emails/send-email
//
// Both providers take fetch as an injected dependency (defaulting to the
// global fetch) so tests can mock the HTTP boundary without a real network
// call or real credentials.
import { SimulatedNotificationProvider } from '@/features/crm/infrastructure/notification-provider';
import type {
  NotificationDispatchResult,
  NotificationMessage,
  NotificationProvider,
} from '@/features/crm/infrastructure/notification-provider';
import { env } from '@/lib/env';

const WHATSAPP_API_VERSION = 'v21.0';

export class WhatsAppCloudApiProvider implements NotificationProvider {
  constructor(
    private readonly accessToken: string,
    private readonly phoneNumberId: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async send(message: NotificationMessage): Promise<NotificationDispatchResult> {
    try {
      const response = await this.fetchFn(
        `https://graph.facebook.com/${WHATSAPP_API_VERSION}/${this.phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: message.recipient,
            type: 'text',
            text: { body: message.message },
          }),
        },
      );

      if (!response.ok) {
        const detail = await response.text().catch(() => response.statusText);
        return {
          status: 'FAILED',
          detail: `WhatsApp Cloud API returned ${response.status}: ${detail}`,
        };
      }
      return { status: 'SENT' };
    } catch (error) {
      return {
        status: 'FAILED',
        detail: error instanceof Error ? error.message : 'WhatsApp send failed',
      };
    }
  }
}

export class ResendEmailProvider implements NotificationProvider {
  constructor(
    private readonly apiKey: string,
    private readonly fromEmail: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async send(message: NotificationMessage): Promise<NotificationDispatchResult> {
    try {
      const response = await this.fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromEmail,
          to: [message.recipient],
          subject: message.subject ?? 'A message from your hotel/restaurant',
          text: message.message,
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => response.statusText);
        return { status: 'FAILED', detail: `Resend API returned ${response.status}: ${detail}` };
      }
      return { status: 'SENT' };
    } catch (error) {
      return {
        status: 'FAILED',
        detail: error instanceof Error ? error.message : 'Email send failed',
      };
    }
  }
}

/**
 * Dispatches each message to a real provider per-channel when that
 * channel's env vars are configured, falling back to
 * SimulatedNotificationProvider (Phase 8's placeholder) for any channel
 * that isn't — e.g. an org with Resend configured but no WhatsApp token
 * still gets real email delivery and simulated WhatsApp, rather than an
 * all-or-nothing switch.
 */
export class CompositeNotificationProvider implements NotificationProvider {
  constructor(
    private readonly whatsapp: NotificationProvider | null,
    private readonly email: NotificationProvider | null,
    private readonly fallback: NotificationProvider = new SimulatedNotificationProvider(),
  ) {}

  send(message: NotificationMessage): Promise<NotificationDispatchResult> {
    if (message.channel === 'WHATSAPP' && this.whatsapp) {
      return this.whatsapp.send(message);
    }
    if (message.channel === 'EMAIL' && this.email) {
      return this.email.send(message);
    }
    return this.fallback.send(message);
  }
}

/**
 * The single call site CRM's sendCampaign() switches to (see that file's
 * one-line change) instead of hardcoding SimulatedNotificationProvider.
 * Picks real per-channel providers when configured, otherwise every
 * channel still resolves to the simulated fallback exactly as before.
 */
export function getActiveNotificationProvider(): NotificationProvider {
  const whatsapp =
    env.WHATSAPP_CLOUD_API_TOKEN && env.WHATSAPP_CLOUD_API_PHONE_NUMBER_ID
      ? new WhatsAppCloudApiProvider(
          env.WHATSAPP_CLOUD_API_TOKEN,
          env.WHATSAPP_CLOUD_API_PHONE_NUMBER_ID,
        )
      : null;
  const email =
    env.RESEND_API_KEY && env.RESEND_FROM_EMAIL
      ? new ResendEmailProvider(env.RESEND_API_KEY, env.RESEND_FROM_EMAIL)
      : null;

  return new CompositeNotificationProvider(whatsapp, email);
}

/** Whether at least one real provider (WhatsApp or Email) is active — used by the Integrations UI. */
export function isAnyRealNotificationProviderConfigured(): boolean {
  return Boolean(
    (env.WHATSAPP_CLOUD_API_TOKEN && env.WHATSAPP_CLOUD_API_PHONE_NUMBER_ID) ||
    (env.RESEND_API_KEY && env.RESEND_FROM_EMAIL),
  );
}
