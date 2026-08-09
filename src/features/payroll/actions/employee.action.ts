'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { canManagePayroll } from '../data/permissions';
import { employeeSchema, updateEmployeeSchema } from '../schemas/employee.schema';
import type { ActionResult } from './action-result';

export async function createEmployee(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const parsed = employeeSchema.safeParse({
    memberId: formData.get('memberId'),
    employeeCode: formData.get('employeeCode'),
    jobTitle: formData.get('jobTitle'),
    department: formData.get('department') ?? '',
    employmentType: formData.get('employmentType'),
    payType: formData.get('payType'),
    payRate: formData.get('payRate'),
    hireDate: formData.get('hireDate'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const member = await prisma.member.findFirst({
    where: { id: parsed.data.memberId, organizationId },
  });
  if (!member) {
    return { success: false, error: 'Member not found.' };
  }

  const existing = await prisma.employee.findFirst({
    where: { organizationId, employeeCode: parsed.data.employeeCode },
  });
  if (existing) {
    return {
      success: false,
      error: 'An employee with this code already exists.',
      fieldErrors: { employeeCode: ['Employee code already in use.'] },
    };
  }

  await prisma.employee.create({
    data: {
      organizationId,
      memberId: parsed.data.memberId,
      employeeCode: parsed.data.employeeCode,
      jobTitle: parsed.data.jobTitle,
      department: parsed.data.department || null,
      employmentType: parsed.data.employmentType,
      payType: parsed.data.payType,
      payRate: parsed.data.payRate,
      hireDate: parsed.data.hireDate,
    },
  });

  revalidatePath('/payroll');
  return { success: true };
}

export async function updateEmployee(
  employeeId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const employee = await prisma.employee.findFirst({ where: { id: employeeId, organizationId } });
  if (!employee) {
    return { success: false, error: 'Employee not found.' };
  }

  const parsed = updateEmployeeSchema.safeParse({
    employeeCode: formData.get('employeeCode'),
    jobTitle: formData.get('jobTitle'),
    department: formData.get('department') ?? '',
    employmentType: formData.get('employmentType'),
    payType: formData.get('payType'),
    payRate: formData.get('payRate'),
    hireDate: formData.get('hireDate'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (parsed.data.employeeCode !== employee.employeeCode) {
    const existing = await prisma.employee.findFirst({
      where: { organizationId, employeeCode: parsed.data.employeeCode },
    });
    if (existing) {
      return {
        success: false,
        error: 'An employee with this code already exists.',
        fieldErrors: { employeeCode: ['Employee code already in use.'] },
      };
    }
  }

  await prisma.employee.update({
    where: { id: employeeId },
    data: {
      employeeCode: parsed.data.employeeCode,
      jobTitle: parsed.data.jobTitle,
      department: parsed.data.department || null,
      employmentType: parsed.data.employmentType,
      payType: parsed.data.payType,
      payRate: parsed.data.payRate,
      hireDate: parsed.data.hireDate,
    },
  });

  revalidatePath('/payroll');
  return { success: true };
}

export async function setEmployeeStatus(
  employeeId: string,
  status: 'ACTIVE' | 'INACTIVE',
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const employee = await prisma.employee.findFirst({ where: { id: employeeId, organizationId } });
  if (!employee) {
    return { success: false, error: 'Employee not found.' };
  }

  await prisma.employee.update({ where: { id: employeeId }, data: { status } });
  revalidatePath('/payroll');
  return { success: true };
}
