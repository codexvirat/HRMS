import { describe, expect, it } from 'vitest';

import { computeIngredientConsumption, recalculateAvgCost } from './stock-math';

describe('recalculateAvgCost', () => {
  it('blends existing balance with an incoming receipt', () => {
    const result = recalculateAvgCost(10, 2, 10, 4);
    expect(result.quantity).toBe(20);
    expect(result.avgCost).toBe(3);
  });

  it('adopts the incoming cost when starting from an empty balance', () => {
    const result = recalculateAvgCost(0, 0, 5, 8);
    expect(result.quantity).toBe(5);
    expect(result.avgCost).toBe(8);
  });

  it('weights larger incoming quantities more heavily', () => {
    const result = recalculateAvgCost(5, 10, 15, 2);
    // (5*10 + 15*2) / 20 = 80/20 = 4
    expect(result.quantity).toBe(20);
    expect(result.avgCost).toBe(4);
  });

  it('resets to zero cost when the resulting balance is zero or negative', () => {
    const result = recalculateAvgCost(5, 10, -5, 0);
    expect(result.quantity).toBe(0);
    expect(result.avgCost).toBe(0);
  });
});

describe('computeIngredientConsumption', () => {
  it('scales each ingredient quantity by the ordered quantity', () => {
    const consumption = computeIngredientConsumption(
      [
        { itemId: 'item_flour', unitId: 'unit_kg', quantity: 0.2 },
        { itemId: 'item_cheese', unitId: 'unit_g', quantity: 50 },
      ],
      3,
    );

    expect(consumption).toEqual([
      { itemId: 'item_flour', unitId: 'unit_kg', quantity: 0.6000000000000001 },
      { itemId: 'item_cheese', unitId: 'unit_g', quantity: 150 },
    ]);
  });

  it('returns an empty array for a recipe with no ingredients', () => {
    expect(computeIngredientConsumption([], 4)).toEqual([]);
  });

  it('scales to zero when order quantity is zero', () => {
    const consumption = computeIngredientConsumption(
      [{ itemId: 'item_flour', unitId: 'unit_kg', quantity: 0.2 }],
      0,
    );
    expect(consumption[0].quantity).toBe(0);
  });
});
