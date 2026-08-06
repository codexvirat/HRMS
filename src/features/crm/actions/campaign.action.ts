'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { getActiveNotificationProvider } from '@/features/integrations/actions/notification-provider-real';

import { resolveCampaignAudience } from '../data/campaigns';
import { campaignSchema } from '../schemas/campaign.schema';
import type { ActionResult } from './action-result';

export async function createCampaign(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = campaignSchema.safeParse({
    name: formData.get('name'),
    channel: formData.get('channel'),
    message: formData.get('message'),
    audience: formData.get('audience'),
    audienceTierId: formData.get('audienceTierId') || undefined,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.campaign.create({
    data: {
      organizationId,
      name: parsed.data.name,
      channel: parsed.data.channel,
      message: parsed.data.message,
      audience: parsed.data.audience,
      audienceTierId: parsed.data.audience === 'TIER' ? (parsed.data.audienceTierId ?? null) : null,
    },
  });
  revalidatePath('/crm/campaigns');
  return { success: true };
}

export async function deleteCampaign(campaignId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, organizationId } });
  if (!campaign) {
    return { success: false, error: 'Campaign not found.' };
  }
  if (campaign.status === 'SENT') {
    return {
      success: false,
      error: 'A sent campaign cannot be deleted (it has a notification history).',
    };
  }

  await prisma.campaign.delete({ where: { id: campaignId } });
  revalidatePath('/crm/campaigns');
  return { success: true };
}

export interface SendCampaignResult extends ActionResult {
  recipientCount?: number;
}

/**
 * Dispatches a DRAFT campaign: resolves its audience, sends one message per
 * recipient through the configured NotificationProvider (currently
 * SimulatedNotificationProvider — see its doc comment), and writes one
 * NotificationLog row per attempt regardless of outcome. Recipients missing
 * the contact channel the campaign needs (no email on file for an EMAIL
 * campaign, no phone for SMS/WHATSAPP) are skipped rather than logged as
 * FAILED — there's nothing to retry once a real provider replaces the
 * simulation, so counting them as a delivery attempt would be misleading.
 */
export async function sendCampaign(campaignId: string): Promise<SendCampaignResult> {
  const organizationId = await requireActiveOrganizationId();

  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, organizationId } });
  if (!campaign) {
    return { success: false, error: 'Campaign not found.' };
  }
  if (campaign.status !== 'DRAFT') {
    return { success: false, error: 'This campaign has already been sent.' };
  }

  const audience = await resolveCampaignAudience(organizationId, campaign);
  // Phase 11 (Integrations) call-through: picks a real WhatsApp/Email
  // provider per channel when configured, falling back to
  // SimulatedNotificationProvider (Phase 8's original placeholder)
  // otherwise. This is the one place CRM defers to Integrations — see
  // getActiveNotificationProvider()'s doc comment.
  const provider = getActiveNotificationProvider();

  const targetable = audience.filter((customer) =>
    campaign.channel === 'EMAIL' ? Boolean(customer.email) : Boolean(customer.phone),
  );

  const dispatches = await Promise.all(
    targetable.map(async (customer) => {
      const recipient = campaign.channel === 'EMAIL' ? customer.email! : customer.phone;
      const result = await provider.send({
        channel: campaign.channel,
        recipient,
        message: campaign.message,
      });
      return {
        organizationId,
        campaignId: campaign.id,
        customerId: customer.id,
        channel: campaign.channel,
        recipient,
        message: campaign.message,
        status: result.status,
      };
    }),
  );

  await prisma.$transaction([
    ...(dispatches.length > 0 ? [prisma.notificationLog.createMany({ data: dispatches })] : []),
    prisma.campaign.update({
      where: { id: campaignId },
      data: { status: 'SENT', sentAt: new Date() },
    }),
  ]);

  revalidatePath('/crm/campaigns');
  revalidatePath('/crm/notifications');
  revalidatePath('/crm');
  return { success: true, recipientCount: dispatches.length };
}
