// "Employee Reports" scoped to what the schema actually tracks: there is no
// Employee/Staff/Shift/Attendance model anywhere in this schema (see
// prisma/schema.prisma) — the only records that tie a person to the
// organization are Member (role + join date) and AuditLog (an action trail,
// optionally attributed to a userId). This report is therefore a staff
// roster plus an audit-log activity count per user, not attendance,
// performance, or shift data — none of that exists to report on.

import { prisma } from '@/core/infrastructure/db/prisma';

import type { DateRange } from '../lib/date-range';

export interface StaffRosterEntry {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  joinedAt: Date;
}

export interface UserActivitySummary {
  userId: string;
  name: string;
  email: string;
  actionCount: number;
  lastAction: { action: string; createdAt: Date } | null;
}

export interface EmployeeReport {
  roster: StaffRosterEntry[];
  activity: UserActivitySummary[];
}

export async function getEmployeeReport(
  organizationId: string,
  dateRange: DateRange,
): Promise<EmployeeReport> {
  const [members, logs] = await Promise.all([
    prisma.member.findMany({
      where: { organizationId },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.auditLog.findMany({
      where: { organizationId, createdAt: { gte: dateRange.from, lt: dateRange.to } },
      orderBy: { createdAt: 'desc' },
      select: { userId: true, action: true, createdAt: true },
    }),
  ]);

  const logsByUser = new Map<string, { action: string; createdAt: Date }[]>();
  for (const log of logs) {
    if (!log.userId) continue; // system/unattributed actions aren't anyone's activity
    const list = logsByUser.get(log.userId) ?? [];
    list.push({ action: log.action, createdAt: log.createdAt });
    logsByUser.set(log.userId, list);
  }

  return {
    roster: members.map((member) => ({
      memberId: member.id,
      userId: member.userId,
      name: member.user.name || member.user.email,
      email: member.user.email,
      role: member.role,
      joinedAt: member.createdAt,
    })),
    // logs are already ordered createdAt desc, so entry[0] is the most recent
    activity: members.map((member) => {
      const memberLogs = logsByUser.get(member.userId) ?? [];
      return {
        userId: member.userId,
        name: member.user.name || member.user.email,
        email: member.user.email,
        actionCount: memberLogs.length,
        lastAction: memberLogs[0] ?? null,
      };
    }),
  };
}
