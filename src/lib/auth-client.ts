import { magicLinkClient, organizationClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import {
  ac,
  adminRole,
  managerRole,
  ownerRole,
  staffRole,
} from '@/core/infrastructure/auth/permissions';

export const authClient = createAuthClient({
  plugins: [
    organizationClient({
      ac,
      roles: { owner: ownerRole, admin: adminRole, manager: managerRole, staff: staffRole },
    }),
    twoFactorClient({ twoFactorPage: '/two-factor' }),
    magicLinkClient(),
  ],
});

export const { signIn, signUp, signOut, useSession } = authClient;
