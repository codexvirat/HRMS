'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { getSystemNotifications } from '@/features/admin/data/notifications';
import { ResendEmailProvider } from '@/features/integrations/actions/notification-provider-real';
import { env } from '@/lib/env';

import type { ActionResult } from './action-result';

export interface SendAlertEmailResult extends ActionResult {
  sentCount?: number;
}

/**
 * Emails every current "needs attention" system notification (low stock,
 * overdue invoices — see getSystemNotifications) to the org's owner/admin
 * members, using the same real ResendEmailProvider CRM campaigns use. No
 * dedup/frequency control here by design — this is invoked either by a
 * human clicking "Send now" (Admin → Notifications) or by an external
 * scheduler hitting POST /api/v1/alerts/dispatch, which controls its own
 * cadence (e.g. once daily). Building a cron scheduler into this Next.js
 * app itself is out of scope — see that route's doc comment.
 */
export async function sendSystemAlertEmails(
  organizationId: string,
): Promise<{ success: boolean; error?: string; sentCount: number }> {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    return { success: false, error: 'Email is not configured — see Integrations.', sentCount: 0 };
  }

  const alerts = await getSystemNotifications(organizationId);
  if (alerts.length === 0) {
    return { success: true, sentCount: 0 };
  }

  const recipients = await prisma.member.findMany({
    where: { organizationId, role: { in: ['owner', 'admin'] } },
    include: { user: { select: { email: true } } },
  });
  const emails = [...new Set(recipients.map((m) => m.user.email))];
  if (emails.length === 0) {
    return { success: true, sentCount: 0 };
  }

  const subject = `${alerts.length} alert${alerts.length === 1 ? '' : 's'} need your attention`;
  const body = alerts.map((a) => `${a.title}\n${a.message}`).join('\n\n');
  const provider = new ResendEmailProvider(env.RESEND_API_KEY, env.RESEND_FROM_EMAIL);

  let sentCount = 0;
  for (const email of emails) {
    const result = await provider.send({
      channel: 'EMAIL',
      recipient: email,
      message: body,
      subject,
    });
    await prisma.notificationLog.create({
      data: {
        organizationId,
        channel: 'EMAIL',
        recipient: email,
        message: `${subject}\n\n${body}`,
        status: result.status,
      },
    });
    if (result.status === 'SENT') sentCount++;
  }

  return { success: true, sentCount };
}

export async function sendSystemAlertEmailsAction(): Promise<SendAlertEmailResult> {
  const organizationId = await requireActiveOrganizationId();
  const result = await sendSystemAlertEmails(organizationId);
  revalidatePath('/admin/notifications');
  return { success: result.success, error: result.error, sentCount: result.sentCount };
}
