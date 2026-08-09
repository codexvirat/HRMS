'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';

import { canManagePayroll } from '../data/permissions';
import { computePayslip } from '../data/payroll-math';
import { payrollRunSchema, payslipDeductionsSchema } from '../schemas/payroll-run.schema';
import type { ActionResult } from './action-result';

export interface CreatePayrollRunResult extends ActionResult {
  runId?: string;
}

export async function createPayrollRun(
  _prev: CreatePayrollRunResult | null,
  formData: FormData,
): Promise<CreatePayrollRunResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const parsed = payrollRunSchema.safeParse({
    periodStart: formData.get('periodStart'),
    periodEnd: formData.get('periodEnd'),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const { periodStart, periodEnd } = parsed.data;

  const existingRun = await prisma.payrollRun.findFirst({
    where: { organizationId, periodStart, periodEnd },
  });
  if (existingRun) {
    return { success: false, error: 'A payroll run for this period already exists.' };
  }

  const employees = await prisma.employee.findMany({
    where: { organizationId, status: 'ACTIVE' },
  });
  if (employees.length === 0) {
    return { success: false, error: 'No active employees to run payroll for.' };
  }

  const attendance = await prisma.attendanceRecord.findMany({
    where: {
      organizationId,
      employeeId: { in: employees.map((e) => e.id) },
      date: { gte: periodStart, lte: periodEnd },
    },
  });

  const attendanceByEmployee = new Map<string, (typeof attendance)[number][]>();
  for (const record of attendance) {
    const list = attendanceByEmployee.get(record.employeeId) ?? [];
    list.push(record);
    attendanceByEmployee.set(record.employeeId, list);
  }

  const payslipData: Prisma.PayslipCreateManyInput[] = employees.map((employee) => {
    const records = attendanceByEmployee.get(employee.id) ?? [];
    const result = computePayslip({
      payType: employee.payType,
      payRate: Number(employee.payRate),
      periodStart,
      periodEnd,
      attendanceStatuses: records.map((r) => r.status),
    });

    return {
      organizationId,
      payrollRunId: '', // filled in after run creation via $transaction below
      employeeId: employee.id,
      daysPresent: result.daysPresent,
      daysAbsent: result.daysAbsent,
      daysOnLeave: result.daysOnLeave,
      hoursWorked: result.hoursWorked,
      basicPay: result.basicPay,
      deductions: 0,
      netPay: result.basicPay,
    };
  });

  const run = await prisma.$transaction(async (tx) => {
    const created = await tx.payrollRun.create({
      data: { organizationId, periodStart, periodEnd },
    });
    await tx.payslip.createMany({
      data: payslipData.map((data) => ({ ...data, payrollRunId: created.id })),
    });
    return created;
  });

  revalidatePath('/payroll/runs');
  return { success: true, runId: run.id };
}

export async function updatePayslipDeductions(
  payslipId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const parsed = payslipDeductionsSchema.safeParse({ deductions: formData.get('deductions') });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const payslip = await prisma.payslip.findFirst({
    where: { id: payslipId, organizationId },
    include: { payrollRun: true },
  });
  if (!payslip) {
    return { success: false, error: 'Payslip not found.' };
  }
  if (payslip.payrollRun.status === 'FINALIZED') {
    return { success: false, error: 'This payroll run is finalized and can no longer be edited.' };
  }

  const netPay = Math.max(0, Number(payslip.basicPay) - parsed.data.deductions);
  await prisma.payslip.update({
    where: { id: payslipId },
    data: { deductions: parsed.data.deductions, netPay },
  });

  revalidatePath(`/payroll/runs/${payslip.payrollRunId}`);
  return { success: true };
}

export async function finalizePayrollRun(runId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const run = await prisma.payrollRun.findFirst({ where: { id: runId, organizationId } });
  if (!run) {
    return { success: false, error: 'Payroll run not found.' };
  }

  await prisma.payrollRun.update({
    where: { id: runId },
    data: { status: 'FINALIZED', finalizedAt: new Date() },
  });

  revalidatePath(`/payroll/runs/${runId}`);
  revalidatePath('/payroll/runs');
  return { success: true };
}

export async function markPayslipPaid(payslipId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManagePayroll(organizationId))) {
    return { success: false, error: 'You do not have permission to manage payroll.' };
  }

  const payslip = await prisma.payslip.findFirst({ where: { id: payslipId, organizationId } });
  if (!payslip) {
    return { success: false, error: 'Payslip not found.' };
  }

  await prisma.payslip.update({
    where: { id: payslipId },
    data: { status: 'PAID', paidAt: new Date() },
  });

  revalidatePath(`/payroll/runs/${payslip.payrollRunId}`);
  return { success: true };
}
