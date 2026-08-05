'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { customerSchema } from '../schemas/customer.schema';
import type { ActionResult } from './action-result';

export async function createCustomer(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = customerSchema.safeParse({
    phone: formData.get('phone'),
    name: formData.get('name'),
    email: formData.get('email'),
    dateOfBirth: formData.get('dateOfBirth'),
    anniversaryDate: formData.get('anniversaryDate'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.customer.findFirst({
    where: { organizationId, phone: parsed.data.phone },
  });
  if (existing) {
    return { success: false, error: 'A customer with this phone number already exists.' };
  }

  await prisma.customer.create({
    data: {
      organizationId,
      phone: parsed.data.phone,
      name: parsed.data.name || null,
      email: parsed.data.email || null,
      dateOfBirth: parsed.data.dateOfBirth ? new Date(parsed.data.dateOfBirth) : null,
      anniversaryDate: parsed.data.anniversaryDate ? new Date(parsed.data.anniversaryDate) : null,
    },
  });
  revalidatePath('/crm/customers');
  return { success: true };
}

export async function updateCustomer(
  customerId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const customer = await prisma.customer.findFirst({ where: { id: customerId, organizationId } });
  if (!customer) {
    return { success: false, error: 'Customer not found.' };
  }

  const parsed = customerSchema.safeParse({
    phone: formData.get('phone'),
    name: formData.get('name'),
    email: formData.get('email'),
    dateOfBirth: formData.get('dateOfBirth'),
    anniversaryDate: formData.get('anniversaryDate'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const clash = await prisma.customer.findFirst({
    where: { organizationId, phone: parsed.data.phone, NOT: { id: customerId } },
  });
  if (clash) {
    return { success: false, error: 'Another customer already uses this phone number.' };
  }

  await prisma.customer.update({
    where: { id: customerId },
    data: {
      phone: parsed.data.phone,
      name: parsed.data.name || null,
      email: parsed.data.email || null,
      dateOfBirth: parsed.data.dateOfBirth ? new Date(parsed.data.dateOfBirth) : null,
      anniversaryDate: parsed.data.anniversaryDate ? new Date(parsed.data.anniversaryDate) : null,
    },
  });
  revalidatePath('/crm/customers');
  revalidatePath(`/crm/customers/${customerId}`);
  return { success: true };
}
