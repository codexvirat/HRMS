import { describe, expect, it } from 'vitest';

import { stockTransferSchema, transferLineSchema } from './stock-transfer.schema';

describe('transferLineSchema', () => {
  it('rejects a negative quantity', () => {
    expect(transferLineSchema.safeParse({ itemId: 'item_1', quantity: '-2' }).success).toBe(false);
  });
});

describe('stockTransferSchema', () => {
  it('rejects when source and destination warehouses match', () => {
    const result = stockTransferSchema.safeParse({
      fromWarehouseId: 'wh_1',
      toWarehouseId: 'wh_1',
      lines: [{ itemId: 'item_1', quantity: '2' }],
    });
    expect(result.success).toBe(false);
  });

  it('accepts a valid transfer', () => {
    const result = stockTransferSchema.safeParse({
      fromWarehouseId: 'wh_1',
      toWarehouseId: 'wh_2',
      lines: [{ itemId: 'item_1', quantity: '2' }],
    });
    expect(result.success).toBe(true);
  });
});
