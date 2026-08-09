'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { canManagePayroll } from '../data/permissions';
import { shiftAssignmentSchema, shiftTemplateSchema } from '../schemas/shift.schema';
import type { ActionResult } from './action-result';

export async function createShiftTemplate(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const parsed = shiftTemplateSchema.safeParse({
    name: formData.get('name'),
    startTime: formData.get('startTime'),
    endTime: formData.get('endTime'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.shiftTemplate.findFirst({
    where: { organizationId, name: parsed.data.name },
  });
  if (existing) {
    return {
      success: false,
      error: 'A shift with this name already exists.',
      fieldErrors: { name: ['Name already in use.'] },
    };
  }

  await prisma.shiftTemplate.create({ data: { organizationId, ...parsed.data } });
  revalidatePath('/payroll/shifts');
  return { success: true };
}

export async function deleteShiftTemplate(shiftTemplateId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const shiftTemplate = await prisma.shiftTemplate.findFirst({
    where: { id: shiftTemplateId, organizationId },
  });
  if (!shiftTemplate) {
    return { success: false, error: 'Shift not found.' };
  }

  await prisma.shiftTemplate.delete({ where: { id: shiftTemplateId } });
  revalidatePath('/payroll/shifts');
  return { success: true };
}

export async function assignShift(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const parsed = shiftAssignmentSchema.safeParse({
    employeeId: formData.get('employeeId'),
    shiftTemplateId: formData.get('shiftTemplateId'),
    date: formData.get('date'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const [employee, shiftTemplate] = await Promise.all([
    prisma.employee.findFirst({ where: { id: parsed.data.employeeId, organizationId } }),
    prisma.shiftTemplate.findFirst({
      where: { id: parsed.data.shiftTemplateId, organizationId },
    }),
  ]);
  if (!employee || !shiftTemplate) {
    return { success: false, error: 'Employee or shift not found.' };
  }

  await prisma.shiftAssignment.upsert({
    where: { employeeId_date: { employeeId: parsed.data.employeeId, date: parsed.data.date } },
    create: {
      organizationId,
      employeeId: parsed.data.employeeId,
      shiftTemplateId: parsed.data.shiftTemplateId,
      date: parsed.data.date,
    },
    update: { shiftTemplateId: parsed.data.shiftTemplateId },
  });

  revalidatePath('/payroll/shifts');
  return { success: true };
}

export async function removeShiftAssignment(assignmentId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const assignment = await prisma.shiftAssignment.findFirst({
    where: { id: assignmentId, organizationId },
  });
  if (!assignment) {
    return { success: false, error: 'Assignment not found.' };
  }

  await prisma.shiftAssignment.delete({ where: { id: assignmentId } });
  revalidatePath('/payroll/shifts');
  return { success: true };
}
