import { describe, expect, it } from 'vitest';

import { poLineSchema, purchaseOrderSchema, receiveLineSchema } from './purchase-order.schema';

describe('poLineSchema', () => {
  it('accepts a valid line', () => {
    expect(
      poLineSchema.safeParse({ itemId: 'item_1', quantity: '5', unitCost: '2.5' }).success,
    ).toBe(true);
  });

  it('rejects a negative quantity', () => {
    expect(
      poLineSchema.safeParse({ itemId: 'item_1', quantity: '-5', unitCost: '2.5' }).success,
    ).toBe(false);
  });

  it('rejects a zero quantity', () => {
    expect(
      poLineSchema.safeParse({ itemId: 'item_1', quantity: '0', unitCost: '2.5' }).success,
    ).toBe(false);
  });
});

describe('purchaseOrderSchema', () => {
  it('requires at least one line', () => {
    const result = purchaseOrderSchema.safeParse({ supplierId: 'sup_1', lines: [] });
    expect(result.success).toBe(false);
  });

  it('accepts a valid purchase order', () => {
    const result = purchaseOrderSchema.safeParse({
      supplierId: 'sup_1',
      lines: [{ itemId: 'item_1', quantity: '10', unitCost: '3' }],
    });
    expect(result.success).toBe(true);
  });
});

describe('receiveLineSchema', () => {
  it('accepts a receive quantity at or below the ordered quantity', () => {
    const result = receiveLineSchema.safeParse({
      poItemId: 'poi_1',
      orderedQuantity: 10,
      quantity: 10,
      unitCost: '3',
      batchNo: 'B-001',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a receive quantity above the ordered quantity', () => {
    const result = receiveLineSchema.safeParse({
      poItemId: 'poi_1',
      orderedQuantity: 10,
      quantity: 15,
      unitCost: '3',
      batchNo: 'B-001',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a negative received quantity', () => {
    const result = receiveLineSchema.safeParse({
      poItemId: 'poi_1',
      orderedQuantity: 10,
      quantity: -1,
      unitCost: '3',
      batchNo: 'B-001',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a missing batch number', () => {
    const result = receiveLineSchema.safeParse({
      poItemId: 'poi_1',
      orderedQuantity: 10,
      quantity: 5,
      unitCost: '3',
      batchNo: '',
    });
    expect(result.success).toBe(false);
  });
});
