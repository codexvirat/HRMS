import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { canManageOrgSettings } from '@/features/admin/data/permissions';
import { getOrganization, parseOrgSettings } from '@/features/admin/data/org-settings';
import { OrgSettingsForm } from '@/features/admin/components/org-settings-form';

export default async function AdminSettingsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [organization, canManage] = await Promise.all([
    getOrganization(organizationId),
    canManageOrgSettings(organizationId),
  ]);

  return (
    <OrgSettingsForm
      name={organization.name}
      slug={organization.slug}
      settings={parseOrgSettings(organization.settings)}
      canManage={canManage}
    />
  );
}
