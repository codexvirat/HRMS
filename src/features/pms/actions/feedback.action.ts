'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { guestFeedbackSchema } from '../schemas/feedback.schema';
import type { ActionResult } from './action-result';

export async function submitGuestFeedback(
  reservationId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = guestFeedbackSchema.safeParse({
    rating: formData.get('rating'),
    comment: formData.get('comment'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const reservation = await prisma.reservation.findFirst({
    where: { id: reservationId, organizationId },
  });
  if (!reservation) {
    return { success: false, error: 'Reservation not found.' };
  }

  await prisma.guestFeedback.create({
    data: {
      organizationId,
      guestId: reservation.guestId,
      reservationId,
      rating: parsed.data.rating,
      comment: parsed.data.comment || null,
    },
  });

  revalidatePath(`/pms/reservations/${reservationId}`);
  revalidatePath(`/pms/guests/${reservation.guestId}`);
  return { success: true };
}
