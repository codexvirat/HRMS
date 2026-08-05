import { prisma } from '@/core/infrastructure/db/prisma';

export interface MemberRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  joinedAt: Date;
}

export async function getOrgMembers(organizationId: string): Promise<MemberRow[]> {
  const members = await prisma.member.findMany({
    where: { organizationId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'asc' },
  });

  return members.map((member) => ({
    id: member.id,
    userId: member.userId,
    name: member.user.name || member.user.email,
    email: member.user.email,
    role: member.role,
    joinedAt: member.createdAt,
  }));
}

export interface PendingInvitationRow {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: Date;
  createdAt: Date;
}

export async function getPendingInvitations(
  organizationId: string,
): Promise<PendingInvitationRow[]> {
  const invitations = await prisma.invitation.findMany({
    where: { organizationId, status: 'pending' },
    orderBy: { createdAt: 'desc' },
  });

  return invitations.map((invitation) => ({
    id: invitation.id,
    email: invitation.email,
    role: invitation.role ?? 'staff',
    status: invitation.status,
    expiresAt: invitation.expiresAt,
    createdAt: invitation.createdAt,
  }));
}
