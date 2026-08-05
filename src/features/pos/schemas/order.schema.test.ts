import { describe, expect, it } from 'vitest';

import { orderSchema } from './order.schema';

describe('orderSchema', () => {
  it('accepts a dine-in order with a table selected', () => {
    const result = orderSchema.safeParse({
      type: 'DINE_IN',
      tableIds: ['table_1'],
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      notes: '',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a dine-in order with no table selected', () => {
    const result = orderSchema.safeParse({
      type: 'DINE_IN',
      tableIds: [],
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      notes: '',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a takeaway order with a customer name', () => {
    const result = orderSchema.safeParse({
      type: 'TAKEAWAY',
      tableIds: [],
      customerName: 'Jane Doe',
      customerPhone: '',
      deliveryAddress: '',
      notes: '',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a takeaway order with no customer name', () => {
    const result = orderSchema.safeParse({
      type: 'TAKEAWAY',
      tableIds: [],
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      notes: '',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a delivery order with no address', () => {
    const result = orderSchema.safeParse({
      type: 'DELIVERY',
      tableIds: [],
      customerName: 'Jane Doe',
      customerPhone: '',
      deliveryAddress: '',
      notes: '',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a delivery order with a customer name and address', () => {
    const result = orderSchema.safeParse({
      type: 'DELIVERY',
      tableIds: [],
      customerName: 'Jane Doe',
      customerPhone: '',
      deliveryAddress: '221B Baker Street',
      notes: '',
    });
    expect(result.success).toBe(true);
  });
});
