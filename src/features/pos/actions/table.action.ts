'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { tableSchema } from '../schemas/table.schema';
import type { ActionResult } from './action-result';

export async function createTable(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = tableSchema.safeParse({
    name: formData.get('name'),
    capacity: formData.get('capacity'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.posTable.findFirst({
    where: { organizationId, name: parsed.data.name },
  });
  if (existing) {
    return {
      success: false,
      error: 'A table with this name already exists.',
      fieldErrors: { name: ['A table with this name already exists.'] },
    };
  }

  await prisma.posTable.create({
    data: { organizationId, name: parsed.data.name, capacity: parsed.data.capacity },
  });

  revalidatePath('/pos/tables');
  return { success: true };
}

export async function deleteTable(tableId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const table = await prisma.posTable.findFirst({ where: { id: tableId, organizationId } });
  if (!table) {
    return { success: false, error: 'Table not found.' };
  }
  if (table.status !== 'AVAILABLE') {
    return { success: false, error: 'This table is currently in use.' };
  }

  await prisma.posTable.delete({ where: { id: tableId } });
  revalidatePath('/pos/tables');
  return { success: true };
}
