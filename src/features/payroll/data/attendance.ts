import { prisma } from '@/core/infrastructure/db/prisma';

export function getAttendanceForDate(organizationId: string, date: Date) {
  return prisma.attendanceRecord.findMany({
    where: { organizationId, date },
  });
}

export function getAttendanceForPeriod(
  organizationId: string,
  employeeIds: string[],
  periodStart: Date,
  periodEnd: Date,
) {
  return prisma.attendanceRecord.findMany({
    where: {
      organizationId,
      employeeId: { in: employeeIds },
      date: { gte: periodStart, lte: periodEnd },
    },
  });
}
