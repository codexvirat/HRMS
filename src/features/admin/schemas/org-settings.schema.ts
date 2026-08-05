import { z } from 'zod';

// Organization.settings is an untyped Json column (added by the organization
// plugin's schema.additionalFields in auth.ts) with no shape used anywhere
// yet — this is the first feature to give it one. Kept deliberately minimal:
// just the org-wide preferences a later module (Finance formatting, Reports
// rendering dates) would plausibly want to read.
export const orgSettingsSchema = z.object({
  timezone: z.string().trim().min(1).max(60).optional().or(z.literal('')),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code, e.g. USD')
    .optional()
    .or(z.literal('')),
});
export type OrgSettings = z.infer<typeof orgSettingsSchema>;

// Organization.slug is @unique and used to resolve the active org
// everywhere (see requireActiveOrganizationId and the organization plugin's
// own slug-based lookups) — deliberately not editable here once set.
export const orgProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  timezone: orgSettingsSchema.shape.timezone,
  currency: orgSettingsSchema.shape.currency,
});
export type OrgProfileInput = z.infer<typeof orgProfileSchema>;
