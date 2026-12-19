'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { upsertCustomerFromContact } from '@/features/crm/actions/customer-sync.action';
import { getOrganization, parseOrgSettings } from '@/features/admin/data/org-settings';
import {
  pushInventoryForRange,
  pushNoShowIfApplicable,
} from '@/features/integrations/channel-manager/sync';

import { bookReservation } from '../data/book-reservation';
import { withRoomTypeLock } from '../data/booking-lock';
import { getAvailableRooms } from '../data/reservations';
import { computeStayTotal, toDateOnly } from '../data/pricing';
import { computeGstAmount } from '../data/gst-math';
import { reservationSchema } from '../schemas/reservation.schema';
import type { ActionResult } from './action-result';

const LOYALTY_POINTS_PER_CURRENCY_UNIT = 0.1; // 1 point per 10 spent

// Standard SAC (Services Accounting Code) for "Room or unit accommodation
// services provided by Hotels, INN, Guest House, Club, etc." under GST.
const HOTEL_ACCOMMODATION_SAC = '996311';

function formatDates(dates: Date[]): string {
  return dates.map((d) => d.toISOString().slice(0, 10)).join(', ');
}

export async function createReservation(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = reservationSchema.safeParse({
    guestId: formData.get('guestId'),
    roomTypeId: formData.get('roomTypeId'),
    roomId: formData.get('roomId'),
    checkInDate: formData.get('checkInDate'),
    checkOutDate: formData.get('checkOutDate'),
    adults: formData.get('adults'),
    children: formData.get('children'),
    notes: formData.get('notes'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const guest = await prisma.guest.findFirst({
    where: { id: parsed.data.guestId, organizationId },
  });
  if (!guest) {
    return { success: false, error: 'Guest not found.' };
  }
  if (guest.blacklisted) {
    return { success: false, error: 'This guest is blacklisted and cannot make a reservation.' };
  }

  const checkInDate = new Date(parsed.data.checkInDate);
  const checkOutDate = new Date(parsed.data.checkOutDate);

  const { averageNightlyRate } = await computeStayTotal(
    organizationId,
    parsed.data.roomTypeId,
    checkInDate,
    checkOutDate,
  );

  const booking = await bookReservation({
    organizationId,
    guestId: parsed.data.guestId,
    roomTypeId: parsed.data.roomTypeId,
    roomId: parsed.data.roomId,
    checkInDate,
    checkOutDate,
    adults: parsed.data.adults,
    children: parsed.data.children,
    notes: parsed.data.notes || null,
    rateSnapshot: averageNightlyRate,
  });

  if (!booking.ok) {
    if (booking.reason === 'SOLD_OUT') {
      return {
        success: false,
        error: `This room type is sold out on ${formatDates(booking.soldOutDates)}.`,
      };
    }
    return {
      success: false,
      error: 'That room is no longer available for the selected dates.',
      fieldErrors: { roomId: ['Not available for the selected dates.'] },
    };
  }

  // Channel manager: after the response, never blocking or failing the booking.
  after(() =>
    pushInventoryForRange(organizationId, [parsed.data.roomTypeId], checkInDate, checkOutDate),
  );

  revalidatePath('/pms/reservations');
  revalidatePath('/dashboard');
  return { success: true };
}

export async function checkInReservation(reservationId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const reservation = await prisma.reservation.findFirst({
    where: { id: reservationId, organizationId },
  });
  if (!reservation) {
    return { success: false, error: 'Reservation not found.' };
  }
  if (reservation.status !== 'CONFIRMED') {
    return { success: false, error: 'Only confirmed reservations can be checked in.' };
  }
  if (!reservation.roomId) {
    return { success: false, error: 'No room assigned to this reservation.' };
  }

  await prisma.$transaction([
    prisma.reservation.update({
      where: { id: reservationId },
      data: { status: 'CHECKED_IN', actualCheckInAt: new Date() },
    }),
    prisma.room.update({ where: { id: reservation.roomId }, data: { status: 'OCCUPIED' } }),
  ]);

  revalidatePath(`/pms/reservations/${reservationId}`);
  revalidatePath('/pms/reservations');
  revalidatePath('/pms/rooms');
  revalidatePath('/dashboard');
  return { success: true };
}

export async function checkOutReservation(reservationId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const reservation = await prisma.reservation.findFirst({
    where: { id: reservationId, organizationId },
    include: { guest: true },
  });
  if (!reservation) {
    return { success: false, error: 'Reservation not found.' };
  }
  if (reservation.status !== 'CHECKED_IN') {
    return { success: false, error: 'Only checked-in reservations can be checked out.' };
  }
  if (!reservation.roomId) {
    return { success: false, error: 'No room assigned to this reservation.' };
  }

  const {
    nights,
    total: subtotal,
    averageNightlyRate,
  } = await computeStayTotal(
    organizationId,
    reservation.roomTypeId,
    reservation.checkInDate,
    reservation.checkOutDate,
  );
  const loyaltyPointsEarned = Math.floor(subtotal * LOYALTY_POINTS_PER_CURRENCY_UNIT);
  const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;

  // GST: 0% unless the org has explicitly set a default rate (Admin →
  // Settings) — never a guessed rate. See gst-math.ts for the CGST/SGST
  // split assumption.
  const organization = await getOrganization(organizationId);
  const { defaultGstRatePercent = 0 } = parseOrgSettings(organization.settings);
  const taxTotal = computeGstAmount(subtotal, defaultGstRatePercent);
  const total = subtotal + taxTotal;

  await prisma.$transaction([
    prisma.reservation.update({
      where: { id: reservationId },
      data: { status: 'CHECKED_OUT', actualCheckOutAt: new Date() },
    }),
    prisma.room.update({ where: { id: reservation.roomId }, data: { status: 'CLEANING' } }),
    prisma.housekeepingTask.create({
      data: { organizationId, roomId: reservation.roomId, status: 'PENDING' },
    }),
    prisma.guest.update({
      where: { id: reservation.guestId },
      data: { loyaltyPoints: { increment: loyaltyPointsEarned } },
    }),
    prisma.invoice.create({
      data: {
        organizationId,
        reservationId,
        invoiceNumber,
        subtotal,
        taxTotal,
        total,
        status: 'UNPAID',
        lineItems: {
          create: [
            {
              description: `Room charge (${nights} night${nights === 1 ? '' : 's'})`,
              quantity: nights,
              unitPrice: averageNightlyRate,
              amount: subtotal,
              hsnSac: HOTEL_ACCOMMODATION_SAC,
              gstRatePercent: defaultGstRatePercent,
            },
          ],
        },
      },
    }),
  ]);

  // Best-effort: feeds the CRM Customer record (org-wide, phone-keyed)
  // alongside the Guest.loyaltyPoints increment above. This is a
  // deliberate judgment call, not an oversight — see
  // upsertCustomerFromContact's doc comment in
  // src/features/crm/actions/customer-sync.action.ts for the full
  // reasoning. Reuses `loyaltyPointsEarned` (the exact number just written
  // to Guest) rather than recomputing it, so CRM and PMS never disagree on
  // how many points a single checkout earned. Only fires when the guest has
  // a phone on file, since Customer is keyed by phone.
  if (reservation.guest.phone) {
    await upsertCustomerFromContact(organizationId, {
      phone: reservation.guest.phone,
      name: reservation.guest.name,
      email: reservation.guest.email,
      spendDelta: total,
      pointsDelta: loyaltyPointsEarned,
    });
  }

  // A checked-out stay no longer holds inventory, so an early departure
  // frees today → original check-out on the OTAs.
  after(() =>
    pushInventoryForRange(
      organizationId,
      [reservation.roomTypeId],
      toDateOnly(new Date()),
      reservation.checkOutDate,
    ),
  );

  revalidatePath(`/pms/reservations/${reservationId}`);
  revalidatePath('/pms/reservations');
  revalidatePath('/pms/rooms');
  revalidatePath('/pms/housekeeping');
  revalidatePath('/pms/guests');
  revalidatePath('/dashboard');
  return { success: true };
}

export async function cancelReservation(reservationId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const reservation = await prisma.reservation.findFirst({
    where: { id: reservationId, organizationId },
  });
  if (!reservation) {
    return { success: false, error: 'Reservation not found.' };
  }
  if (!['CONFIRMED', 'CHECKED_IN'].includes(reservation.status)) {
    return { success: false, error: 'This reservation cannot be cancelled.' };
  }

  const wasCheckedIn = reservation.status === 'CHECKED_IN';

  await prisma.$transaction([
    prisma.reservation.update({ where: { id: reservationId }, data: { status: 'CANCELLED' } }),
    ...(wasCheckedIn && reservation.roomId
      ? [prisma.room.update({ where: { id: reservation.roomId }, data: { status: 'CLEANING' } })]
      : []),
  ]);

  after(() =>
    pushInventoryForRange(
      organizationId,
      [reservation.roomTypeId],
      reservation.checkInDate,
      reservation.checkOutDate,
    ),
  );

  revalidatePath(`/pms/reservations/${reservationId}`);
  revalidatePath('/pms/reservations');
  revalidatePath('/pms/rooms');
  revalidatePath('/dashboard');
  return { success: true };
}

/**
 * Marks a confirmed reservation whose arrival date has come as a no-show.
 * Frees its inventory, and for Booking.com bookings that came through the
 * channel manager, reports the no-show to Aiosell (Booking.com uses it to
 * waive the property's commission).
 */
export async function markNoShow(reservationId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const reservation = await prisma.reservation.findFirst({
    where: { id: reservationId, organizationId },
  });
  if (!reservation) {
    return { success: false, error: 'Reservation not found.' };
  }
  if (reservation.status !== 'CONFIRMED') {
    return { success: false, error: 'Only confirmed reservations can be marked as no-show.' };
  }
  if (toDateOnly(reservation.checkInDate) > toDateOnly(new Date())) {
    return { success: false, error: 'A reservation can only be a no-show on or after arrival.' };
  }

  const { count } = await prisma.reservation.updateMany({
    where: { id: reservationId, status: 'CONFIRMED' },
    data: { status: 'NO_SHOW' },
  });
  if (count === 0) {
    return { success: false, error: 'This reservation was changed by someone else. Reload.' };
  }

  after(async () => {
    await pushInventoryForRange(
      organizationId,
      [reservation.roomTypeId],
      reservation.checkInDate,
      reservation.checkOutDate,
    );
    await pushNoShowIfApplicable(organizationId, reservation);
  });

  revalidatePath(`/pms/reservations/${reservationId}`);
  revalidatePath('/pms/reservations');
  revalidatePath('/dashboard');
  return { success: true };
}

/**
 * Assigns (or changes) the room number on a confirmed reservation — OTA
 * bookings arrive per room type with no room. Runs under the room type's
 * lock and re-checks the room is free for the whole stay. Inventory per
 * type doesn't change, so nothing is pushed to the channel manager.
 */
export async function assignRoom(reservationId: string, roomId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const reservation = await prisma.reservation.findFirst({
    where: { id: reservationId, organizationId },
  });
  if (!reservation) {
    return { success: false, error: 'Reservation not found.' };
  }
  if (reservation.status !== 'CONFIRMED') {
    return { success: false, error: 'Rooms can only be assigned to confirmed reservations.' };
  }

  const assigned = await withRoomTypeLock(organizationId, reservation.roomTypeId, async (tx) => {
    const freeRooms = await getAvailableRooms(
      organizationId,
      reservation.roomTypeId,
      reservation.checkInDate,
      reservation.checkOutDate,
      reservation.id,
      tx,
    );
    if (!freeRooms.some((room) => room.id === roomId)) return false;
    const { count } = await tx.reservation.updateMany({
      where: { id: reservation.id, status: 'CONFIRMED' },
      data: { roomId },
    });
    return count > 0;
  });
  if (!assigned) {
    return { success: false, error: 'That room is not free for this stay. Pick another.' };
  }

  revalidatePath(`/pms/reservations/${reservationId}`);
  revalidatePath('/pms/reservations');
  return { success: true };
}

/** Clears the "Needs attention" flag once a human has dealt with it. */
export async function clearAttention(reservationId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const { count } = await prisma.reservation.updateMany({
    where: { id: reservationId, organizationId },
    data: { needsAttention: false, attentionReason: null },
  });
  if (count === 0) {
    return { success: false, error: 'Reservation not found.' };
  }

  revalidatePath(`/pms/reservations/${reservationId}`);
  revalidatePath('/pms/reservations');
  return { success: true };
}
