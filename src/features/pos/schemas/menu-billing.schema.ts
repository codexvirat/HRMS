import { z } from 'zod';

/** GST slabs that apply to food & beverage / restaurant supplies. */
export const GST_RATES = [0, 5, 12, 18, 28] as const;

export const shortCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{0,10}$/, 'Up to 10 letters/digits, no spaces');

/** '' = use the organization's default GST rate. */
export const gstRateFieldSchema = z
  .string()
  .trim()
  .refine((v) => v === '' || (GST_RATES as readonly number[]).includes(Number(v)), {
    message: 'Choose 0, 5, 12, 18 or 28',
  })
  .transform((v) => (v === '' ? null : Number(v)));

export const hsnSacSchema = z
  .string()
  .trim()
  .regex(/^(\d{4,8})?$/, '4–8 digits');

const rowName = z.string().trim().min(1, 'Name is required').max(60);

function uniqueNames<T extends { name: string }>(rows: T[]) {
  return new Set(rows.map((r) => r.name.toLowerCase())).size === rows.length;
}

export const variantRowsSchema = z
  .array(z.object({ name: rowName, price: z.coerce.number().positive('Price must be > 0') }))
  .max(20)
  .refine(uniqueNames, 'Variant names must be different');

export const menuItemBillingSchema = z.object({
  shortCode: shortCodeSchema,
  gstRatePercent: gstRateFieldSchema,
  hsnSac: hsnSacSchema,
  variants: variantRowsSchema,
  addonGroupIds: z.array(z.string().min(1)).max(20),
  /** '' = follow the category's station. */
  stationId: z
    .string()
    .trim()
    .default('')
    .transform((v) => v || null),
});

export const addonGroupSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(60),
    minSelect: z.coerce.number().int().min(0).max(20),
    // 0 = no limit
    maxSelect: z.coerce.number().int().min(0).max(20),
    addons: z
      .array(
        z.object({ name: rowName, price: z.coerce.number().min(0, 'Price can’t be negative') }),
      )
      .min(1, 'Add at least one add-on')
      .max(50)
      .refine(uniqueNames, 'Add-on names must be different'),
  })
  .refine((g) => g.maxSelect === 0 || g.maxSelect >= g.minSelect, {
    message: 'Max must be 0 (no limit) or at least Min',
    path: ['maxSelect'],
  })
  .refine((g) => g.minSelect <= g.addons.length, {
    message: 'Min can’t exceed the number of add-ons',
    path: ['minSelect'],
  });

/** Zips parallel form fields (name[] / price[]) into rows, dropping fully blank ones. */
export function zipRows(names: FormDataEntryValue[], prices: FormDataEntryValue[]) {
  return names
    .map((name, i) => ({ name: String(name).trim(), price: String(prices[i] ?? '').trim() }))
    .filter((row) => row.name !== '' || row.price !== '');
}
