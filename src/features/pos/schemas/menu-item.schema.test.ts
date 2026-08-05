import { describe, expect, it } from 'vitest';

import { menuItemSchema } from './menu-item.schema';

describe('menuItemSchema', () => {
  it('accepts a valid menu item', () => {
    const result = menuItemSchema.safeParse({
      categoryId: 'cat_1',
      name: 'Spring Rolls',
      price: '8.50',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a non-positive price', () => {
    const result = menuItemSchema.safeParse({
      categoryId: 'cat_1',
      name: 'Spring Rolls',
      price: '0',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a missing category', () => {
    const result = menuItemSchema.safeParse({ categoryId: '', name: 'Spring Rolls', price: '8' });
    expect(result.success).toBe(false);
  });
});
