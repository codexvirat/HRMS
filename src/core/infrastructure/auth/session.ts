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

/**
 * Gates the platform-wide super-admin console (src/features/platform-admin)
 * — a completely separate privilege from any org-scoped Member.role, keyed
 * off User.isPlatformAdmin instead. Nothing in the app can set this flag on
 * itself: today the only way to make the first platform admin is a manual
 * DB update (e.g. `UPDATE users SET "isPlatformAdmin" = true WHERE email =
 * '...'`) or a one-off script, run directly against the database by
 * whoever operates the platform. There is deliberately no self-service UI
 * for granting it.
 */
export async function requirePlatformAdmin(): Promise<Session> {
  const session = await requireSession();
  if (!session.user.isPlatformAdmin) {
    redirect('/dashboard');
  }
  return session;
}

/**
 * For JSON API routes called by client code (e.g. the offline billing
 * sync): the active organization id, or null when there is no session —
 * never a redirect, which a `fetch()` would silently follow to an HTML
 * login page and mistake for success.
 */
export async function getActiveOrganizationIdForApi(): Promise<string | null> {
  const session = await getCurrentSession();
  if (!session) return null;
  const sessionOrgId = (session.session as { activeOrganizationId?: string | null })
    .activeOrganizationId;
  if (sessionOrgId) return sessionOrgId;
  const membership = await prisma.member.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'asc' },
  });
  return membership?.organizationId ?? null;
}

export interface ApiSession {
  organizationId: string;
  userId: string;
  userName: string;
  /** Member.role in the active organization, e.g. "owner" | "admin" | "manager" | "staff". */
  role: string;
}

/** Like getActiveOrganizationIdForApi, plus who is calling and their org role. */
export async function getApiSession(): Promise<ApiSession | null> {
  const session = await getCurrentSession();
  if (!session) return null;
  const sessionOrgId = (session.session as { activeOrganizationId?: string | null })
    .activeOrganizationId;
  const membership = await prisma.member.findFirst({
    where: {
      userId: session.user.id,
      ...(sessionOrgId ? { organizationId: sessionOrgId } : {}),
    },
    orderBy: { createdAt: 'asc' },
  });
  if (!membership) return null;
  return {
    organizationId: membership.organizationId,
    userId: session.user.id,
    userName: session.user.name || session.user.email,
    role: membership.role,
  };
}
