import { headers } from 'next/headers';

import { auth } from '@/core/infrastructure/auth/auth';

/**
 * Checks the calling user's code-defined role permissions for the
 * `payroll: ['manage']` resource — only owner and admin roles have it (see
 * src/core/infrastructure/auth/permissions.ts). Payroll has no view-only
 * tier: Manager/Staff get no access at all. Used to gate the /payroll
 * section and every mutating payroll action.
 */
export async function canManagePayroll(organizationId: string): Promise<boolean> {
  try {
    const result = await auth.api.hasPermission({
      body: { organizationId, permissions: { payroll: ['manage'] } },
      headers: await headers(),
    });
    return Boolean(result?.success);
  } catch {
    return false;
  }
}
