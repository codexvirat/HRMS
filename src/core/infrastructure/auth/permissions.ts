import { createAccessControl } from 'better-auth/plugins/access';
import { defaultStatements } from 'better-auth/plugins/organization/access';

/**
 * Module resources map 1:1 to the platform's future feature modules
 * (Hotel PMS, Restaurant POS, Inventory ERP, Finance, CRM, Reports, Admin).
 * Org/member/invitation/team/ac statements come from Better Auth's
 * organization plugin defaults so member and invitation management keep
 * working once custom roles replace the plugin's built-in ones.
 */
const statement = {
  ...defaultStatements,
  pms: ['view', 'manage'],
  pos: ['view', 'manage'],
  inventory: ['view', 'manage'],
  finance: ['view', 'manage'],
  crm: ['view', 'manage'],
  reports: ['view'],
  settings: ['manage'],
  payroll: ['view', 'manage'],
} as const;

export const ac = createAccessControl(statement);

export const ownerRole = ac.newRole({
  organization: ['update', 'delete'],
  member: ['create', 'update', 'delete'],
  invitation: ['create', 'cancel'],
  team: ['create', 'update', 'delete'],
  ac: ['create', 'read', 'update', 'delete'],
  pms: ['view', 'manage'],
  pos: ['view', 'manage'],
  inventory: ['view', 'manage'],
  finance: ['view', 'manage'],
  crm: ['view', 'manage'],
  reports: ['view'],
  settings: ['manage'],
  payroll: ['view', 'manage'],
});

export const adminRole = ac.newRole({
  organization: ['update'],
  member: ['create', 'update', 'delete'],
  invitation: ['create', 'cancel'],
  team: ['create', 'update', 'delete'],
  ac: [],
  pms: ['view', 'manage'],
  pos: ['view', 'manage'],
  inventory: ['view', 'manage'],
  finance: ['view', 'manage'],
  crm: ['view', 'manage'],
  reports: ['view'],
  // Phase 10 (Admin): org Settings page is owner/admin-only, gated on this.
  settings: ['manage'],
  // Phase 13 (Payroll): salary/HR data is owner/admin-only, no view-only tier.
  payroll: ['view', 'manage'],
});

export const managerRole = ac.newRole({
  organization: [],
  member: [],
  invitation: ['create'],
  team: [],
  ac: [],
  pms: ['view', 'manage'],
  pos: ['view', 'manage'],
  inventory: ['view', 'manage'],
  finance: ['view'],
  crm: ['view', 'manage'],
  reports: ['view'],
  settings: [],
  payroll: [],
});

export const staffRole = ac.newRole({
  organization: [],
  member: [],
  invitation: [],
  team: [],
  ac: [],
  pms: ['view'],
  pos: ['view', 'manage'],
  inventory: ['view'],
  finance: [],
  crm: ['view'],
  reports: [],
  settings: [],
  payroll: [],
});
