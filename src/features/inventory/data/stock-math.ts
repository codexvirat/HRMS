// Pure stock-costing math, deliberately free of any Prisma/env import so it
// can be unit-tested without pulling in the database/env-validation chain
// (same rationale as pos/data/order-totals.ts).

export interface WeightedAverageCost {
  quantity: number;
  avgCost: number;
}

/**
 * Recomputes the weighted-average cost of a stock position after receiving
 * `incomingQty` units at `incomingCost` each, on top of an existing balance
 * of `currentQty` units valued at `currentAvgCost` each.
 */
export function recalculateAvgCost(
  currentQty: number,
  currentAvgCost: number,
  incomingQty: number,
  incomingCost: number,
): WeightedAverageCost {
  const newQty = currentQty + incomingQty;
  if (newQty <= 0) {
    return { quantity: newQty, avgCost: 0 };
  }
  const newAvgCost = (currentQty * currentAvgCost + incomingQty * incomingCost) / newQty;
  return { quantity: newQty, avgCost: newAvgCost };
}

export interface RecipeIngredientLine {
  itemId: string;
  unitId: string;
  quantity: number;
}

export interface IngredientConsumption {
  itemId: string;
  unitId: string;
  quantity: number;
}

/**
 * Scales a recipe's per-unit ingredient quantities by the number of menu
 * items ordered, producing the raw-material quantities to deduct from
 * inventory for that order line.
 */
export function computeIngredientConsumption(
  recipeIngredients: RecipeIngredientLine[],
  orderQty: number,
): IngredientConsumption[] {
  return recipeIngredients.map((ingredient) => ({
    itemId: ingredient.itemId,
    unitId: ingredient.unitId,
    quantity: ingredient.quantity * orderQty,
  }));
}
