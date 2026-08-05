import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/core/infrastructure/db/prisma';

interface LogAuditInput {
  action: string;
  entityType: string;
  entityId?: string;
  organizationId?: string | null;
  userId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export async function logAudit(input: LogAuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      organizationId: input.organizationId ?? null,
      userId: input.userId ?? null,
      metadata: input.metadata,
    },
  });
}
