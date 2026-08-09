// Outbound-message abstraction for CRM campaigns.
//
// No SMS/WhatsApp/Email provider is configured anywhere in this repo yet —
// .env.example only has DATABASE_URL/REDIS_URL/BETTER_AUTH/S3/RAZORPAY/
// STRIPE keys, the same "documented but unfilled" pattern already used for
// RAZORPAY_KEY_ID/STRIPE_SECRET_KEY before those integrations existed. This
// interface is the seam a real provider (Twilio for SMS, Meta's WhatsApp
// Cloud API, Resend/SendGrid for email, ...) plugs into later — swap the
// concrete implementation `sendCampaign()` constructs, nothing else in the
// CRM feature needs to change.
import type { CampaignChannel } from '@/generated/prisma/enums';

export interface NotificationMessage {
  channel: CampaignChannel;
  recipient: string;
  message: string;
  /** EMAIL only — falls back to a generic subject when omitted (see ResendEmailProvider). */
  subject?: string;
}

export interface NotificationDispatchResult {
  status: 'SENT' | 'FAILED';
  /** Human-readable detail, kept for a future error column; unused today. */
  detail?: string;
}

export interface NotificationProvider {
  send(message: NotificationMessage): Promise<NotificationDispatchResult>;
}

/**
 * Placeholder provider used until a real SMS/WhatsApp/Email integration is
 * configured. It always reports SENT rather than QUEUED — a simulation that
 * could only ever end up "pending forever" would be a worse stand-in than
 * one that completes, since every caller downstream (Campaign.sentAt,
 * NotificationLog.status) already expects a dispatch to resolve. It logs to
 * the console in dev so the "send" is at least observable during testing.
 */
export class SimulatedNotificationProvider implements NotificationProvider {
  async send(message: NotificationMessage): Promise<NotificationDispatchResult> {
    if (process.env.NODE_ENV !== 'production') {
      console.log(
        `[crm:notification:simulated] ${message.channel} -> ${message.recipient}: ${message.message}`,
      );
    }
    return { status: 'SENT' };
  }
}

export function getNotificationProvider(): NotificationProvider {
  return new SimulatedNotificationProvider();
}
