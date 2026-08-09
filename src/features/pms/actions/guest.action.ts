'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { blacklistSchema } from '../schemas/blacklist.schema';
import { guestSchema } from '../schemas/guest.schema';
import type { ActionResult } from './action-result';

export async function createGuest(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = guestSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    phone: formData.get('phone'),
    idProofType: formData.get('idProofType'),
    idProofNumber: formData.get('idProofNumber'),
    gstin: formData.get('gstin'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.guest.create({
    data: {
      organizationId,
      name: parsed.data.name,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      idProofType: parsed.data.idProofType || null,
      idProofNumber: parsed.data.idProofNumber || null,
      gstin: parsed.data.gstin || null,
    },
  });

  revalidatePath('/pms/guests');
  return { success: true };
}

export async function updateGuestBlacklist(
  guestId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = blacklistSchema.safeParse({
    blacklisted: formData.get('blacklisted') === 'true',
    blacklistReason: formData.get('blacklistReason'),
  });

  if (!parsed.success) {
    return { success: false, error: 'Invalid input.' };
  }

  const guest = await prisma.guest.findFirst({ where: { id: guestId, organizationId } });
  if (!guest) {
    return { success: false, error: 'Guest not found.' };
  }

  await prisma.guest.update({
    where: { id: guestId },
    data: {
      blacklisted: parsed.data.blacklisted,
      blacklistReason: parsed.data.blacklisted ? parsed.data.blacklistReason || null : null,
    },
  });

  revalidatePath('/pms/guests');
  revalidatePath(`/pms/guests/${guestId}`);
  return { success: true };
}
