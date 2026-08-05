'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { recipeSchema } from '../schemas/recipe.schema';
import type { ActionResult } from './action-result';

/**
 * Replaces a menu item's recipe wholesale — simpler and safer than diffing
 * individual ingredient rows, and recipes are short lists edited as a unit.
 */
export async function upsertRecipe(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  let rawIngredients: unknown;
  try {
    rawIngredients = JSON.parse(String(formData.get('ingredientsJson') || '[]'));
  } catch {
    return { success: false, error: 'Invalid ingredient list.' };
  }

  const parsed = recipeSchema.safeParse({
    menuItemId: formData.get('menuItemId'),
    ingredients: rawIngredients,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const menuItem = await prisma.posMenuItem.findFirst({
    where: { id: parsed.data.menuItemId, organizationId },
  });
  if (!menuItem) {
    return { success: false, error: 'Menu item not found.' };
  }

  const itemIds = [...new Set(parsed.data.ingredients.map((i) => i.itemId))];
  const unitIds = [...new Set(parsed.data.ingredients.map((i) => i.unitId))];
  const [items, units] = await Promise.all([
    prisma.inventoryItem.findMany({ where: { id: { in: itemIds }, organizationId } }),
    prisma.unitOfMeasure.findMany({ where: { id: { in: unitIds }, organizationId } }),
  ]);
  if (items.length !== itemIds.length || units.length !== unitIds.length) {
    return { success: false, error: 'One or more selected items/units were not found.' };
  }

  await prisma.$transaction([
    prisma.recipeIngredient.deleteMany({
      where: { recipe: { menuItemId: parsed.data.menuItemId } },
    }),
    prisma.recipe.upsert({
      where: { menuItemId: parsed.data.menuItemId },
      create: {
        organizationId,
        menuItemId: parsed.data.menuItemId,
        ingredients: {
          create: parsed.data.ingredients.map((ingredient) => ({
            itemId: ingredient.itemId,
            unitId: ingredient.unitId,
            quantity: ingredient.quantity,
          })),
        },
      },
      update: {
        ingredients: {
          create: parsed.data.ingredients.map((ingredient) => ({
            itemId: ingredient.itemId,
            unitId: ingredient.unitId,
            quantity: ingredient.quantity,
          })),
        },
      },
    }),
  ]);

  revalidatePath('/inventory/recipes');
  revalidatePath(`/inventory/recipes/${parsed.data.menuItemId}`);
  return { success: true };
}
