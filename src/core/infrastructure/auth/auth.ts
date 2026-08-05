import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { magicLink } from 'better-auth/plugins/magic-link';
import { organization } from 'better-auth/plugins/organization';
import { twoFactor } from 'better-auth/plugins/two-factor';

import { prisma } from '@/core/infrastructure/db/prisma';
import { env } from '@/lib/env';

import { logAudit } from './audit-log';
import { ac, adminRole, managerRole, ownerRole, staffRole } from './permissions';

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await logAudit({
            action: 'user.registered',
            entityType: 'User',
            entityId: user.id,
            userId: user.id,
          });
        },
      },
    },
    session: {
      create: {
        after: async (session) => {
          await logAudit({
            action: 'user.signed_in',
            entityType: 'User',
            entityId: session.userId,
            userId: session.userId,
            organizationId: (session.activeOrganizationId as string | null | undefined) ?? null,
          });
        },
      },
    },
  },
  user: {
    additionalFields: {
      // Platform-operator flag surfaced on session.user for
      // requirePlatformAdmin() to check — never settable by the client
      // (input: false), only ever flipped by a direct DB update. See that
      // guard's doc comment in session.ts for the bootstrap story.
      isPlatformAdmin: {
        type: 'boolean',
        required: false,
        input: false,
        defaultValue: false,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // Not gated on verification: blocking sign-in until a (currently
    // console-logged, not really delivered) email is clicked would break
    // the register -> create organization -> dashboard flow. Verification
    // still happens (sendOnSignUp below) and the dashboard shows a reminder
    // for unverified accounts.
    requireEmailVerification: false,
    // TODO(notifications phase): replace with real email delivery (Resend/SES/etc).
    sendResetPassword: async ({ user, url }) => {
      console.log(`[auth] Password reset link for ${user.email}: ${url}`);
    },
  },
  emailVerification: {
    // TODO(notifications phase): replace with real email delivery (Resend/SES/etc).
    sendVerificationEmail: async ({ user, url }) => {
      console.log(`[auth] Verification link for ${user.email}: ${url}`);
    },
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
  },
  plugins: [
    organization({
      ac,
      roles: { owner: ownerRole, admin: adminRole, manager: managerRole, staff: staffRole },
      creatorRole: 'owner',
      organizationHooks: {
        afterCreateOrganization: async ({ organization, user }) => {
          await logAudit({
            action: 'organization.created',
            entityType: 'Organization',
            entityId: organization.id,
            organizationId: organization.id,
            userId: user.id,
          });
        },
      },
      // TODO(notifications phase): replace with real email delivery (Resend/SES/etc).
      // Until then, the invite-member action (src/features/admin/actions/member.action.ts)
      // surfaces this same link directly in the UI for the inviter to copy and share.
      sendInvitationEmail: async ({ id, email, organization }) => {
        console.log(
          `[auth] Invitation for ${email} to join ${organization.name}: ${env.NEXT_PUBLIC_APP_URL}/accept-invitation?id=${id}`,
        );
      },
      schema: {
        organization: {
          additionalFields: {
            status: {
              type: 'string',
              required: false,
              input: false,
              defaultValue: 'TRIAL',
            },
            settings: {
              type: 'json',
              required: false,
              input: false,
              defaultValue: {},
            },
          },
        },
      },
    }),
    twoFactor(),
    magicLink({
      // TODO(notifications phase): replace with real email delivery (Resend/SES/etc).
      sendMagicLink: async ({ email, url }) => {
        console.log(`[auth] Magic link for ${email}: ${url}`);
      },
    }),
    // Must be last: lets server actions set auth cookies in Next.js App Router.
    nextCookies(),
  ],
});
