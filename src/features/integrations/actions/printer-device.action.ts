'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { printerDeviceSchema } from '../schemas/printer-device.schema';
import type { ActionResult } from './action-result';

export async function createPrinterDevice(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = printerDeviceSchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    ipAddress: formData.get('ipAddress'),
    port: formData.get('port') || undefined,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.printerDevice.create({ data: { organizationId, ...parsed.data } });

  revalidatePath('/integrations/printers');
  return { success: true };
}

export async function togglePrinterDeviceActive(printerDeviceId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const printer = await prisma.printerDevice.findFirst({
    where: { id: printerDeviceId, organizationId },
  });
  if (!printer) {
    return { success: false, error: 'Printer not found.' };
  }

  await prisma.printerDevice.update({
    where: { id: printerDeviceId },
    data: { isActive: !printer.isActive },
  });

  revalidatePath('/integrations/printers');
  return { success: true };
}

export async function deletePrinterDevice(printerDeviceId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const printer = await prisma.printerDevice.findFirst({
    where: { id: printerDeviceId, organizationId },
  });
  if (!printer) {
    return { success: false, error: 'Printer not found.' };
  }

  await prisma.printerDevice.delete({ where: { id: printerDeviceId } });

  revalidatePath('/integrations/printers');
  return { success: true };
}
