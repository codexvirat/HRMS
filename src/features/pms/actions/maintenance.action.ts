'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { maintenanceTicketSchema } from '../schemas/maintenance.schema';
import type { ActionResult } from './action-result';

export async function createMaintenanceTicket(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = maintenanceTicketSchema.safeParse({
    roomId: formData.get('roomId'),
    title: formData.get('title'),
    description: formData.get('description'),
    priority: formData.get('priority'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.$transaction([
    prisma.maintenanceTicket.create({
      data: {
        organizationId,
        roomId: parsed.data.roomId,
        title: parsed.data.title,
        description: parsed.data.description || null,
        priority: parsed.data.priority,
      },
    }),
    prisma.room.update({ where: { id: parsed.data.roomId }, data: { status: 'MAINTENANCE' } }),
  ]);

  revalidatePath('/pms/maintenance');
  revalidatePath('/pms/rooms');
  revalidatePath('/dashboard');
  return { success: true };
}

export async function resolveMaintenanceTicket(ticketId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const ticket = await prisma.maintenanceTicket.findFirst({
    where: { id: ticketId, organizationId },
  });
  if (!ticket) {
    return { success: false, error: 'Ticket not found.' };
  }

  await prisma.$transaction([
    prisma.maintenanceTicket.update({
      where: { id: ticketId },
      data: { status: 'RESOLVED', resolvedAt: new Date() },
    }),
    prisma.room.update({ where: { id: ticket.roomId }, data: { status: 'AVAILABLE' } }),
  ]);

  revalidatePath('/pms/maintenance');
  revalidatePath('/pms/rooms');
  revalidatePath('/dashboard');
  return { success: true };
}
