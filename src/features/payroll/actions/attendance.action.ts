'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { canManagePayroll } from '../data/permissions';
import { attendanceSchema } from '../schemas/attendance.schema';
import type { ActionResult } from './action-result';

export async function markAttendance(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const parsed = attendanceSchema.safeParse({
    employeeId: formData.get('employeeId'),
    date: formData.get('date'),
    status: formData.get('status'),
    notes: formData.get('notes') ?? '',
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const employee = await prisma.employee.findFirst({
    where: { id: parsed.data.employeeId, organizationId },
  });
  if (!employee) {
    return { success: false, error: 'Employee not found.' };
  }

  await prisma.attendanceRecord.upsert({
    where: { employeeId_date: { employeeId: parsed.data.employeeId, date: parsed.data.date } },
    create: {
      organizationId,
      employeeId: parsed.data.employeeId,
      date: parsed.data.date,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
    },
    update: { status: parsed.data.status, notes: parsed.data.notes || null },
  });

  revalidatePath('/payroll/attendance');
  return { success: true };
}
