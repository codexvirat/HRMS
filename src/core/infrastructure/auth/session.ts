import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { prisma } from '@/core/infrastructure/db/prisma';

import { auth } from './auth';

export async function getCurrentSession() {
  return auth.api.getSession({ headers: await headers() });
}

export type Session = NonNullable<Awaited<ReturnType<typeof getCurrentSession>>>;

export async function requireSession(): Promise<Session> {
  const session = await getCurrentSession();
  if (!session) {
    redirect('/login');
  }
  return session;
}

/**
 * Resolves the session's active organization, falling back to the user's
 * first membership for sessions created before an active org was set.
 */
export async function requireActiveOrganizationId(): Promise<string> {
  const session = await requireSession();
  const sessionOrgId = (session.session as { activeOrganizationId?: string | null })
    .activeOrganizationId;
  if (sessionOrgId) return sessionOrgId;

  const membership = await prisma.member.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'asc' },
  });

  if (!membership) {
    redirect('/register');
  }

  return membership.organizationId;
}
