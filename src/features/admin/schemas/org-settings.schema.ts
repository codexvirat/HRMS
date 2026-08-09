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
  // GST (Phase 14) — org-level tax identity used on invoice PDFs and the GST
  // e-invoice JSON export. All optional: an org that hasn't set these just
  // gets 0% GST computed on checkout (see checkOutReservation), never a
  // guessed rate.
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z0-9]{13}$/, 'Use a valid 15-character GSTIN')
    .optional()
    .or(z.literal('')),
  stateCode: z
    .string()
    .trim()
    .regex(/^[0-9]{2}$/, 'Use a 2-digit GST state code, e.g. 27')
    .optional()
    .or(z.literal('')),
  // Kept as a validated numeric string here (FormData is always strings) —
  // parseOrgSettings (data/org-settings.ts) narrows the stored Json value to
  // a real `number` for consumers like checkOutReservation.
  defaultGstRatePercent: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a percentage number, e.g. 12')
    .optional()
    .or(z.literal('')),
});
// defaultGstRatePercent is validated here as a string (FormData is always
// strings) but stored/consumed as a real number — see parseOrgSettings
// (data/org-settings.ts), which is what every other reader (checkout math,
// invoice PDF, GST e-invoice export) actually uses.
export type OrgSettings = Omit<z.infer<typeof orgSettingsSchema>, 'defaultGstRatePercent'> & {
  defaultGstRatePercent?: number;
};

// Organization.slug is @unique and used to resolve the active org
// everywhere (see requireActiveOrganizationId and the organization plugin's
// own slug-based lookups) — deliberately not editable here once set.
export const orgProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  timezone: orgSettingsSchema.shape.timezone,
  currency: orgSettingsSchema.shape.currency,
  gstin: orgSettingsSchema.shape.gstin,
  stateCode: orgSettingsSchema.shape.stateCode,
  defaultGstRatePercent: orgSettingsSchema.shape.defaultGstRatePercent,
});
export type OrgProfileInput = z.infer<typeof orgProfileSchema>;
