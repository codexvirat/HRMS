'use server';

import { prisma } from '@/core/infrastructure/db/prisma';

import type { ActionResult } from './submit-contact.action';
import { demoBookingSchema } from '../schemas/demo-booking.schema';

export async function submitDemoBooking(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = demoBookingSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    company: formData.get('company'),
    phone: formData.get('phone'),
    preferredDate: formData.get('preferredDate') || undefined,
    notes: formData.get('notes'),
    website: formData.get('website'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  // Honeypot tripped — report success to the bot without writing anything.
  if (parsed.data.website) {
    return { success: true };
  }

  await prisma.demoBookingRequest.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      company: parsed.data.company || null,
      phone: parsed.data.phone || null,
      preferredDate: parsed.data.preferredDate ?? null,
      notes: parsed.data.notes || null,
    },
  });

  return { success: true };
}
