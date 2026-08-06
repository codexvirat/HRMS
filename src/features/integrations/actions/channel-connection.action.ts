'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { CHANNEL_LABELS } from '../data/channel-labels';
import { channelConnectionSchema } from '../schemas/channel-connection.schema';
import type { ActionResult } from './action-result';

export async function createChannelConnection(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = channelConnectionSchema.safeParse({ channel: formData.get('channel') });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.channelConnection.findFirst({
    where: { organizationId, channel: parsed.data.channel },
  });
  if (existing) {
    return {
      success: false,
      error: `${CHANNEL_LABELS[parsed.data.channel]} is already registered.`,
    };
  }

  await prisma.channelConnection.create({
    data: { organizationId, channel: parsed.data.channel },
  });

  revalidatePath('/integrations/channels');
  return { success: true };
}

export async function deleteChannelConnection(connectionId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const connection = await prisma.channelConnection.findFirst({
    where: { id: connectionId, organizationId },
  });
  if (!connection) {
    return { success: false, error: 'Channel connection not found.' };
  }

  await prisma.channelConnection.delete({ where: { id: connectionId } });

  revalidatePath('/integrations/channels');
  return { success: true };
}

/**
 * "Sync" a channel connection. MANUAL is the one channel this repo can
 * honestly claim to support end to end (it just records that a human
 * synced availability/rates out of band) — every real OTA
 * (Booking.com/Airbnb/Expedia/Agoda/Goibibo) requires a partner API
 * application this environment has no access to, so this deliberately does
 * NOT attempt any network call for them: it just records the honest reason
 * nothing happened. See the CRITICAL SCOPING note in the Phase 11 spec.
 */
export async function syncChannel(connectionId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const connection = await prisma.channelConnection.findFirst({
    where: { id: connectionId, organizationId },
  });
  if (!connection) {
    return { success: false, error: 'Channel connection not found.' };
  }

  if (connection.channel === 'MANUAL') {
    await prisma.channelConnection.update({
      where: { id: connectionId },
      data: {
        status: 'CONNECTED',
        lastSyncAt: new Date(),
        lastSyncNote: 'Manual channel — no automated sync.',
      },
    });
  } else {
    await prisma.channelConnection.update({
      where: { id: connectionId },
      data: {
        status: 'ERROR',
        lastSyncAt: new Date(),
        lastSyncNote: `Requires ${CHANNEL_LABELS[connection.channel]} partner API credentials — not yet connected.`,
      },
    });
  }

  revalidatePath('/integrations/channels');
  return { success: true };
}
