import { headers } from 'next/headers';

import { auth } from '@/core/infrastructure/auth/auth';

/**
 * Checks the calling user's code-defined role permissions (Better Auth's
 * organization access-control plugin, see permissions.ts) for the
 * `settings: ['manage']` resource — currently only owner and admin roles
 * have it. Used to gate both the Settings page's edit form and the
 * updateOrgSettings action itself.
 */
export async function canManageOrgSettings(organizationId: string): Promise<boolean> {
  try {
    const result = await auth.api.hasPermission({
      body: { organizationId, permissions: { settings: ['manage'] } },
      headers: await headers(),
    });
    return Boolean(result?.success);
  } catch {
    return false;
  }
}
