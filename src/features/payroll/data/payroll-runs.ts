import { prisma } from '@/core/infrastructure/db/prisma';

const payslipInclude = {
  include: {
    employee: {
      include: { member: { include: { user: { select: { name: true } } } } },
    },
  },
  orderBy: { employee: { employeeCode: 'asc' } },
} as const;

export function getPayrollRuns(organizationId: string) {
  return prisma.payrollRun.findMany({
    where: { organizationId },
    orderBy: { periodStart: 'desc' },
    include: { _count: { select: { payslips: true } } },
  });
}

export function getPayrollRunById(organizationId: string, id: string) {
  return prisma.payrollRun.findFirst({
    where: { id, organizationId },
    include: { payslips: payslipInclude },
  });
}

export function getPayslipForPdf(organizationId: string, payslipId: string) {
  return prisma.payslip.findFirst({
    where: { id: payslipId, organizationId },
    include: {
      payrollRun: true,
      employee: {
        include: { member: { include: { user: { select: { name: true } } } } },
      },
      organization: true,
    },
  });
}
