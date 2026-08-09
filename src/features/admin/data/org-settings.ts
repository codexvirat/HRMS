import { prisma } from '@/core/infrastructure/db/prisma';
import type { OrgSettings } from '../schemas/org-settings.schema';

export function getOrganization(organizationId: string) {
  return prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
}

/** Organization.settings is untyped Json — this narrows it to the shape orgSettingsSchema defines. */
export function parseOrgSettings(settings: unknown): OrgSettings {
  if (settings && typeof settings === 'object') {
    const value = settings as Record<string, unknown>;
    return {
      timezone: typeof value.timezone === 'string' ? value.timezone : undefined,
      currency: typeof value.currency === 'string' ? value.currency : undefined,
      gstin: typeof value.gstin === 'string' ? value.gstin : undefined,
      stateCode: typeof value.stateCode === 'string' ? value.stateCode : undefined,
      defaultGstRatePercent:
        typeof value.defaultGstRatePercent === 'number' ? value.defaultGstRatePercent : undefined,
    };
  }
  return {};
}
