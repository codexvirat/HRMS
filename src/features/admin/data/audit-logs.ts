import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/core/infrastructure/db/prisma';

export interface AuditLogFilter {
  action?: string;
  entityType?: string;
  from?: string;
  to?: string;
}

export interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  userName: string | null;
  userEmail: string | null;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
}

function buildWhere(organizationId: string, filter: AuditLogFilter): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = { organizationId };
  if (filter.action) where.action = filter.action;
  if (filter.entityType) where.entityType = filter.entityType;
  if (filter.from || filter.to) {
    where.createdAt = {
      ...(filter.from ? { gte: new Date(filter.from) } : {}),
      // End-of-day so a "to" date filter includes that entire day's activity.
      ...(filter.to ? { lte: new Date(`${filter.to}T23:59:59.999`) } : {}),
    };
  }
  return where;
}

export async function getAuditLogs(
  organizationId: string,
  filter: AuditLogFilter = {},
): Promise<AuditLogRow[]> {
  const logs = await prisma.auditLog.findMany({
    where: buildWhere(organizationId, filter),
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return logs.map((log) => ({
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    userName: log.user?.name ?? null,
    userEmail: log.user?.email ?? null,
    metadata: log.metadata,
    createdAt: log.createdAt,
  }));
}

/** Distinct action/entityType values already logged for this org, to populate the filter dropdowns. */
export async function getAuditLogFilterOptions(
  organizationId: string,
): Promise<{ actions: string[]; entityTypes: string[] }> {
  const [actions, entityTypes] = await Promise.all([
    prisma.auditLog.findMany({
      where: { organizationId },
      select: { action: true },
      distinct: ['action'],
      orderBy: { action: 'asc' },
    }),
    prisma.auditLog.findMany({
      where: { organizationId },
      select: { entityType: true },
      distinct: ['entityType'],
      orderBy: { entityType: 'asc' },
    }),
  ]);

  return {
    actions: actions.map((a) => a.action),
    entityTypes: entityTypes.map((e) => e.entityType),
  };
}
