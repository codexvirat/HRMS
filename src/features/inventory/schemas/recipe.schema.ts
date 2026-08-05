import { z } from 'zod';

export const recipeIngredientSchema = z.object({
  itemId: z.string().min(1, 'Item is required'),
  unitId: z.string().min(1, 'Unit is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
});

export const recipeSchema = z.object({
  menuItemId: z.string().min(1, 'Menu item is required'),
  ingredients: z.array(recipeIngredientSchema).min(1, 'Add at least one ingredient'),
});

export type RecipeIngredientInput = z.infer<typeof recipeIngredientSchema>;
export type RecipeInput = z.infer<typeof recipeSchema>;
