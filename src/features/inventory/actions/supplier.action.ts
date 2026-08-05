'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { supplierSchema } from '../schemas/supplier.schema';
import type { ActionResult } from './action-result';

export async function createSupplier(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = supplierSchema.safeParse({
    name: formData.get('name'),
    contactName: formData.get('contactName') ?? '',
    email: formData.get('email') ?? '',
    phone: formData.get('phone') ?? '',
    gstNumber: formData.get('gstNumber') ?? '',
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.supplier.create({
    data: {
      organizationId,
      name: parsed.data.name,
      contactName: parsed.data.contactName || null,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      gstNumber: parsed.data.gstNumber || null,
    },
  });

  revalidatePath('/inventory/suppliers');
  return { success: true };
}

export async function deleteSupplier(supplierId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, organizationId } });
  if (!supplier) {
    return { success: false, error: 'Supplier not found.' };
  }

  const poCount = await prisma.purchaseOrder.count({ where: { supplierId } });
  if (poCount > 0) {
    return {
      success: false,
      error: 'This supplier has purchase orders on file and cannot be deleted.',
    };
  }

  await prisma.supplier.delete({ where: { id: supplierId } });
  revalidatePath('/inventory/suppliers');
  return { success: true };
}
