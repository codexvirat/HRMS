'use server';

import { revalidatePath } from 'next/cache';

import { prisma } from '@/core/infrastructure/db/prisma';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';

import { roomTypeSchema } from '../schemas/room-type.schema';
import type { ActionResult } from './action-result';

export async function createRoomType(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = roomTypeSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description'),
    baseRate: formData.get('baseRate'),
    capacity: formData.get('capacity'),
    amenities: formData.get('amenities'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const amenities = parsed.data.amenities
    ? parsed.data.amenities
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  await prisma.roomType.create({
    data: {
      organizationId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      baseRate: parsed.data.baseRate,
      capacity: parsed.data.capacity,
      amenities,
    },
  });

  revalidatePath('/pms/room-types');
  return { success: true };
}

export async function deleteRoomType(roomTypeId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const roomType = await prisma.roomType.findFirst({ where: { id: roomTypeId, organizationId } });
  if (!roomType) {
    return { success: false, error: 'Room type not found.' };
  }

  const roomCount = await prisma.room.count({ where: { roomTypeId, organizationId } });
  if (roomCount > 0) {
    return { success: false, error: 'Remove all rooms of this type before deleting it.' };
  }

  await prisma.roomType.delete({ where: { id: roomTypeId } });
  revalidatePath('/pms/room-types');
  return { success: true };
}
