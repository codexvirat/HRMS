'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import type { ActionResult } from './action-result';

export async function updateHousekeepingStatus(
  taskId: string,
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE',
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const task = await prisma.housekeepingTask.findFirst({
    where: { id: taskId, organizationId },
  });
  if (!task) {
    return { success: false, error: 'Task not found.' };
  }

  await prisma.$transaction([
    prisma.housekeepingTask.update({ where: { id: taskId }, data: { status } }),
    ...(status === 'DONE'
      ? [prisma.room.update({ where: { id: task.roomId }, data: { status: 'AVAILABLE' as const } })]
      : []),
  ]);

  revalidatePath('/pms/housekeeping');
  revalidatePath('/pms/rooms');
  revalidatePath('/dashboard');
  return { success: true };
}
