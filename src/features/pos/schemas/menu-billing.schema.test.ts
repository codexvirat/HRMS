import { describe, expect, it } from 'vitest';

import { addonGroupSchema, menuItemBillingSchema, zipRows } from './menu-billing.schema';

const base = { shortCode: '', gstRatePercent: '', hsnSac: '', variants: [], addonGroupIds: [] };

describe('menuItemBillingSchema', () => {
  it('uppercases the short code and maps a blank GST rate to null (org default)', () => {
    const parsed = menuItemBillingSchema.parse({ ...base, shortCode: ' pbm ', gstRatePercent: '' });
    expect(parsed.shortCode).toBe('PBM');
    expect(parsed.gstRatePercent).toBeNull();
    expect(menuItemBillingSchema.parse({ ...base, gstRatePercent: '18' }).gstRatePercent).toBe(18);
  });

  it('rejects a non-slab GST rate, a spaced short code and a bad HSN', () => {
    expect(menuItemBillingSchema.safeParse({ ...base, gstRatePercent: '7' }).success).toBe(false);
    expect(menuItemBillingSchema.safeParse({ ...base, shortCode: 'P B' }).success).toBe(false);
    expect(menuItemBillingSchema.safeParse({ ...base, hsnSac: '12' }).success).toBe(false);
    expect(menuItemBillingSchema.safeParse({ ...base, hsnSac: '996331' }).success).toBe(true);
  });

  it('validates variant rows (positive price, unique names)', () => {
    const ok = {
      ...base,
      variants: [
        { name: 'Half', price: '180' },
        { name: 'Full', price: '280' },
      ],
    };
    expect(menuItemBillingSchema.parse(ok).variants[0].price).toBe(180);
    expect(
      menuItemBillingSchema.safeParse({
        ...base,
        variants: [
          { name: 'Half', price: '1' },
          { name: 'half', price: '2' },
        ],
      }).success,
    ).toBe(false);
    expect(
      menuItemBillingSchema.safeParse({ ...base, variants: [{ name: 'Half', price: '0' }] })
        .success,
    ).toBe(false);
  });
});

describe('addonGroupSchema', () => {
  const group = {
    name: 'Extras',
    minSelect: '0',
    maxSelect: '2',
    addons: [{ name: 'Cheese', price: '30' }],
  };

  it('accepts a valid group, including free add-ons and "no limit" max', () => {
    expect(addonGroupSchema.safeParse(group).success).toBe(true);
    expect(
      addonGroupSchema.safeParse({
        ...group,
        maxSelect: '0',
        addons: [{ name: 'Onion', price: '0' }],
      }).success,
    ).toBe(true);
  });

  it('rejects max < min, min > number of add-ons, and an empty group', () => {
    expect(addonGroupSchema.safeParse({ ...group, minSelect: '2', maxSelect: '1' }).success).toBe(
      false,
    );
    expect(addonGroupSchema.safeParse({ ...group, minSelect: '3', maxSelect: '0' }).success).toBe(
      false,
    );
    expect(addonGroupSchema.safeParse({ ...group, addons: [] }).success).toBe(false);
  });
});

describe('zipRows', () => {
  it('pairs names with prices and drops blank rows', () => {
    expect(zipRows(['Half', '', 'Full'], ['180', '', '280'])).toEqual([
      { name: 'Half', price: '180' },
      { name: 'Full', price: '280' },
    ]);
  });
});
