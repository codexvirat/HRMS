import { prisma } from '@/core/infrastructure/db/prisma';

export function getShiftTemplates(organizationId: string) {
  return prisma.shiftTemplate.findMany({
    where: { organizationId },
    orderBy: { startTime: 'asc' },
  });
}

export function getShiftAssignmentsForRange(organizationId: string, from: Date, to: Date) {
  return prisma.shiftAssignment.findMany({
    where: { organizationId, date: { gte: from, lte: to } },
    include: {
      shiftTemplate: true,
      employee: { include: { member: { include: { user: { select: { name: true } } } } } },
    },
    orderBy: { date: 'asc' },
  });
}
