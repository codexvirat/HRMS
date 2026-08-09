'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { propertySchema } from '../schemas/property.schema';
import type { ActionResult } from './action-result';

export async function createProperty(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = propertySchema.safeParse({
    name: formData.get('name'),
    address: formData.get('address'),
    type: formData.get('type'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.property.findFirst({
    where: { organizationId, name: parsed.data.name },
  });
  if (existing) {
    return {
      success: false,
      error: 'A property with this name already exists.',
      fieldErrors: { name: ['Name already in use.'] },
    };
  }

  await prisma.property.create({
    data: {
      organizationId,
      name: parsed.data.name,
      address: parsed.data.address || null,
      type: parsed.data.type,
    },
  });

  revalidatePath('/pms/properties');
  return { success: true };
}

export async function deleteProperty(propertyId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const property = await prisma.property.findFirst({ where: { id: propertyId, organizationId } });
  if (!property) {
    return { success: false, error: 'Property not found.' };
  }

  const roomCount = await prisma.room.count({ where: { propertyId, organizationId } });
  if (roomCount > 0) {
    return {
      success: false,
      error: 'Unassign or delete all rooms under this property before deleting it.',
    };
  }

  await prisma.property.delete({ where: { id: propertyId } });
  revalidatePath('/pms/properties');
  return { success: true };
}
