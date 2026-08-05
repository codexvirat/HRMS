import { describe, expect, it } from 'vitest';

import { inventoryItemSchema } from './item.schema';

describe('inventoryItemSchema', () => {
  it('accepts a valid item', () => {
    const result = inventoryItemSchema.safeParse({
      categoryId: 'cat_1',
      unitId: 'unit_1',
      sku: 'FLR-001',
      name: 'Flour',
      reorderLevel: '10',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a negative reorder level', () => {
    const result = inventoryItemSchema.safeParse({
      categoryId: 'cat_1',
      unitId: 'unit_1',
      sku: 'FLR-001',
      name: 'Flour',
      reorderLevel: '-5',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a missing SKU', () => {
    const result = inventoryItemSchema.safeParse({
      categoryId: 'cat_1',
      unitId: 'unit_1',
      sku: '',
      name: 'Flour',
      reorderLevel: '0',
    });
    expect(result.success).toBe(false);
  });
});
