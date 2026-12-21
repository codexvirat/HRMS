'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { Prisma } from '@/generated/prisma/client';

import { stationSchema } from '../schemas/station.schema';
import type { ActionResult } from './action-result';

async function ownPrinter(organizationId: string, printerId: string | null) {
  if (!printerId) return true;
  return Boolean(
    await prisma.printerDevice.findFirst({ where: { id: printerId, organizationId } }),
  );
}

/** Creates (no `id`) or updates a KOT station. */
export async function saveStation(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const id = String(formData.get('id') ?? '') || null;
  const parsed = stationSchema.safeParse({
    name: formData.get('name') ?? '',
    printerId: formData.get('printerId') ?? '',
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  if (!(await ownPrinter(organizationId, parsed.data.printerId))) {
    return { success: false, error: 'Printer not found.' };
  }
  try {
    if (id) {
      const { count } = await prisma.posStation.updateMany({
        where: { id, organizationId },
        data: parsed.data,
      });
      if (count === 0) return { success: false, error: 'Station not found.' };
    } else {
      const count = await prisma.posStation.count({ where: { organizationId } });
      await prisma.posStation.create({
        data: { organizationId, ...parsed.data, sortOrder: count },
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return {
        success: false,
        error: 'A station with this name already exists.',
        fieldErrors: { name: ['Already exists.'] },
      };
    }
    throw error;
  }
  revalidatePath('/pos/menu');
  return { success: true };
}

export async function deleteStation(stationId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const { count } = await prisma.posStation.deleteMany({
    where: { id: stationId, organizationId },
  });
  if (count === 0) return { success: false, error: 'Station not found.' };
  revalidatePath('/pos/menu');
  return { success: true };
}

/** Routes a whole category's KOTs to a station ('' = none). */
export async function setCategoryStation(
  categoryId: string,
  stationId: string,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (stationId) {
    const station = await prisma.posStation.findFirst({ where: { id: stationId, organizationId } });
    if (!station) return { success: false, error: 'Station not found.' };
  }
  const { count } = await prisma.posMenuCategory.updateMany({
    where: { id: categoryId, organizationId },
    data: { stationId: stationId || null },
  });
  if (count === 0) return { success: false, error: 'Category not found.' };
  revalidatePath('/pos/menu');
  return { success: true };
}
