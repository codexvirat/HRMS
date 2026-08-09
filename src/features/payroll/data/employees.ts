import { prisma } from '@/core/infrastructure/db/prisma';

const memberSelect = {
  select: {
    id: true,
    role: true,
    user: { select: { id: true, name: true, email: true } },
  },
} as const;

export function getEmployees(organizationId: string) {
  return prisma.employee.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    include: { member: memberSelect },
  });
}

export function getEmployeeById(organizationId: string, id: string) {
  return prisma.employee.findFirst({
    where: { id, organizationId },
    include: { member: memberSelect },
  });
}

export function getActiveEmployees(organizationId: string) {
  return prisma.employee.findMany({
    where: { organizationId, status: 'ACTIVE' },
    orderBy: { employeeCode: 'asc' },
    include: { member: memberSelect },
  });
}

/** Org members not yet turned into a payroll Employee — candidates for the "Add employee" dialog. */
export async function getMembersWithoutEmployee(organizationId: string) {
  const members = await prisma.member.findMany({
    where: { organizationId, employee: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true, user: { select: { name: true, email: true } } },
  });
  return members;
}
