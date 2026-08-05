'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId, requireSession } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import type { ActionResult } from './action-result';

export async function markNotificationRead(notificationId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  const notification = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      organizationId,
      OR: [{ userId: null }, { userId: session.user.id }],
    },
  });
  if (!notification) {
    return { success: false, error: 'Notification not found.' };
  }

  await prisma.notification.update({ where: { id: notificationId }, data: { isRead: true } });
  revalidatePath('/admin/notifications');
  return { success: true };
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  await prisma.notification.updateMany({
    where: {
      organizationId,
      isRead: false,
      OR: [{ userId: null }, { userId: session.user.id }],
    },
    data: { isRead: true },
  });

  revalidatePath('/admin/notifications');
  return { success: true };
}
