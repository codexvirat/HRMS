'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { fullResync, getAiosellContext } from '../channel-manager/sync';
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
 * "Sync" a channel connection. AIOSELL runs a full inventory + rates resync
 * through the Aiosell channel manager (which relays to every OTA). MANUAL
 * just records that a human synced availability/rates out of band. Direct
 * OTA connections (Booking.com/Airbnb/Expedia/Agoda/Goibibo/MakeMyTrip)
 * require a partner API application this environment has no access to, so
 * this deliberately does NOT attempt any network call for them: it records
 * the honest reason nothing happened.
 */
export async function syncChannel(connectionId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const connection = await prisma.channelConnection.findFirst({
    where: { id: connectionId, organizationId },
  });
  if (!connection) {
    return { success: false, error: 'Channel connection not found.' };
  }

  if (connection.channel === 'AIOSELL') {
    // The one real automated channel: Aiosell relays to every OTA the hotel
    // enabled in its extranets. fullResync never throws; it writes its own
    // ChannelSyncLog rows and lastSyncNote.
    const ctx = await getAiosellContext(organizationId);
    if (!ctx) {
      await prisma.channelConnection.update({
        where: { id: connectionId },
        data: {
          lastSyncAt: new Date(),
          lastSyncNote: 'Aiosell is not configured — open Configure and save credentials.',
        },
      });
      revalidatePath('/integrations/channels');
      return { success: false, error: 'Configure Aiosell credentials first.' };
    }
    const { inventory, rates } = await fullResync(organizationId);
    revalidatePath('/integrations/channels');
    const errors = [inventory, rates].filter((r) => r && !r.success).map((r) => r!.error);
    if (!inventory && !rates) {
      return { success: false, error: 'No room type is mapped to an Aiosell room code yet.' };
    }
    return errors.length > 0
      ? { success: false, error: `Aiosell: ${errors.join('; ')}` }
      : { success: true };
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
        lastSyncNote: `Requires ${CHANNEL_LABELS[connection.channel]} partner API credentials — not yet connected. Connect this OTA through Aiosell instead.`,
      },
    });
  }

  revalidatePath('/integrations/channels');
  return { success: true };
}
