import { prisma } from '@/core/infrastructure/db/prisma';
import type { CampaignChannel, NotificationStatus } from '@/generated/prisma/enums';

export function getNotificationLogs(
  organizationId: string,
  filters: { channel?: CampaignChannel; status?: NotificationStatus } = {},
) {
  return prisma.notificationLog.findMany({
    where: {
      organizationId,
      ...(filters.channel ? { channel: filters.channel } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: { campaign: { select: { name: true } } },
  });
}
