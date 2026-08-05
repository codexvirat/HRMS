import { prisma } from '@/core/infrastructure/db/prisma';

export interface PlatformOrganizationRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  memberCount: number;
  createdAt: Date;
  planName: string | null;
}

export async function getAllOrganizations(): Promise<PlatformOrganizationRow[]> {
  const organizations = await prisma.organization.findMany({
    include: {
      _count: { select: { members: true } },
      subscription: { include: { plan: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return organizations.map((org) => ({
    id: org.id,
    name: org.name,
    slug: org.slug,
    status: org.status,
    memberCount: org._count.members,
    createdAt: org.createdAt,
    planName: org.subscription?.plan.name ?? null,
  }));
}
