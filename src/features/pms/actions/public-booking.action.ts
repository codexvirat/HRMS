'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';

import { prisma } from '@/core/infrastructure/db/prisma';
import { pushInventoryForRange } from '@/features/integrations/channel-manager/sync';

import { computeStayTotal } from '../data/pricing';
import { getRoomTypeAvailability, soldOutNights } from '../data/availability';
import { bookReservation } from '../data/book-reservation';
import { getOrgBySlugForBooking } from '../data/public-booking';
import { publicBookingSchema } from '../schemas/public-booking.schema';
import type { ActionResult } from './action-result';

export interface PublicBookingResult extends ActionResult {
  reservationId?: string;
}

/**
 * Public, unauthenticated booking submission (src/app/book/[slug]/page.tsx)
 * — the online booking engine. Auto-confirms directly into an available
 * room, same "book now, settle payment at checkout" model the internal
 * New Reservation flow already uses (no payment collection at booking
 * time). `company_website` is a honeypot: a hidden field a real visitor
 * never fills in; a bot that fills every field gets a silent fake success
 * instead of a hint its submission was rejected.
 */
export async function submitPublicBooking(
  slug: string,
  _prev: PublicBookingResult | null,
  formData: FormData,
): Promise<PublicBookingResult> {
  if (formData.get('company_website')) {
    return { success: true };
  }

  const org = await getOrgBySlugForBooking(slug);
  if (!org) {
    return { success: false, error: 'Online booking is not available for this property.' };
  }

  const parsed = publicBookingSchema.safeParse({
    roomTypeId: formData.get('roomTypeId'),
    checkInDate: formData.get('checkInDate'),
    checkOutDate: formData.get('checkOutDate'),
    adults: formData.get('adults'),
    children: formData.get('children') || 0,
    guestName: formData.get('guestName'),
    guestEmail: formData.get('guestEmail'),
    guestPhone: formData.get('guestPhone'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const checkInDate = new Date(parsed.data.checkInDate);
  const checkOutDate = new Date(parsed.data.checkOutDate);

  // Fast, unlocked pre-check so a sold-out attempt doesn't create a guest
  // row; bookReservation re-checks authoritatively under the lock.
  const preCheck = await getRoomTypeAvailability(
    prisma,
    org.id,
    parsed.data.roomTypeId,
    checkInDate,
    checkOutDate,
  );
  if (preCheck.length === 0 || soldOutNights(preCheck).length > 0) {
    return {
      success: false,
      error: 'That room type is no longer available for the selected dates.',
    };
  }

  const guest = await prisma.guest.findFirst({
    where: { organizationId: org.id, phone: parsed.data.guestPhone },
  });
  if (guest?.blacklisted) {
    return {
      success: false,
      error: "We're unable to process this booking online. Please contact the property directly.",
    };
  }

  const guestId = guest
    ? guest.id
    : (
        await prisma.guest.create({
          data: {
            organizationId: org.id,
            name: parsed.data.guestName,
            email: parsed.data.guestEmail,
            phone: parsed.data.guestPhone,
          },
        })
      ).id;

  const { averageNightlyRate } = await computeStayTotal(
    org.id,
    parsed.data.roomTypeId,
    checkInDate,
    checkOutDate,
  );

  // Availability is checked (and the row inserted) inside the room type's
  // advisory lock — see bookReservation.
  const booking = await bookReservation({
    organizationId: org.id,
    guestId,
    roomTypeId: parsed.data.roomTypeId,
    roomId: 'auto',
    checkInDate,
    checkOutDate,
    adults: parsed.data.adults,
    children: parsed.data.children,
    rateSnapshot: averageNightlyRate,
    notes: 'Booked online',
    extra: { source: 'WEBSITE' },
  });
  if (!booking.ok) {
    return {
      success: false,
      error: 'That room type is no longer available for the selected dates.',
    };
  }

  after(() => pushInventoryForRange(org.id, [parsed.data.roomTypeId], checkInDate, checkOutDate));

  revalidatePath('/pms/reservations');
  revalidatePath('/dashboard');
  return { success: true, reservationId: booking.reservationId };
}
