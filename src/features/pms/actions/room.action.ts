'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { pushInventoryForHorizon } from '@/features/integrations/channel-manager/sync';

import { roomSchema } from '../schemas/room.schema';
import type { ActionResult } from './action-result';

export async function createRoom(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = roomSchema.safeParse({
    roomTypeId: formData.get('roomTypeId'),
    // Absent entirely (not just empty) when the org has no properties yet —
    // the Select isn't rendered at all in that case (RoomFormDialog).
    propertyId: formData.get('propertyId') ?? '',
    number: formData.get('number'),
    floor: formData.get('floor'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.room.findFirst({
    where: { organizationId, number: parsed.data.number },
  });
  if (existing) {
    return {
      success: false,
      error: 'A room with this number already exists.',
      fieldErrors: { number: ['A room with this number already exists.'] },
    };
  }

  if (parsed.data.propertyId) {
    const property = await prisma.property.findFirst({
      where: { id: parsed.data.propertyId, organizationId },
    });
    if (!property) {
      return { success: false, error: 'Property not found.' };
    }
  }

  await prisma.room.create({
    data: {
      organizationId,
      roomTypeId: parsed.data.roomTypeId,
      propertyId: parsed.data.propertyId || null,
      number: parsed.data.number,
      floor: parsed.data.floor || null,
    },
  });

  // One more sellable room of this type → push today … +365 to the OTAs.
  after(() => pushInventoryForHorizon(organizationId, [parsed.data.roomTypeId]));

  revalidatePath('/pms/rooms');
  return { success: true };
}

export async function deleteRoom(roomId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const activeReservation = await prisma.reservation.findFirst({
    where: { roomId, organizationId, status: { in: ['CONFIRMED', 'CHECKED_IN'] } },
  });
  if (activeReservation) {
    return { success: false, error: 'This room has an active or upcoming reservation.' };
  }

  const room = await prisma.room.findFirst({ where: { id: roomId, organizationId } });
  if (!room) {
    return { success: false, error: 'Room not found.' };
  }

  await prisma.room.delete({ where: { id: roomId } });
  after(() => pushInventoryForHorizon(organizationId, [room.roomTypeId]));
  revalidatePath('/pms/rooms');
  return { success: true };
}
