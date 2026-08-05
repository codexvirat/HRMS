import { notFound } from 'next/navigation';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { RecipeIngredientsForm } from '@/features/inventory/components/recipe-ingredients-form';
import { getInventoryItemOptions } from '@/features/inventory/data/items';
import { getRecipeByMenuItemId } from '@/features/inventory/data/recipes';
import { getUnitsOfMeasure } from '@/features/inventory/data/units';

export default async function RecipeEditorPage({
  params,
}: {
  params: Promise<{ menuItemId: string }>;
}) {
  const { menuItemId } = await params;
  const organizationId = await requireActiveOrganizationId();

  const menuItem = await prisma.posMenuItem.findFirst({
    where: { id: menuItemId, organizationId },
  });
  if (!menuItem) {
    notFound();
  }

  const [recipe, items, units] = await Promise.all([
    getRecipeByMenuItemId(organizationId, menuItemId),
    getInventoryItemOptions(organizationId),
    getUnitsOfMeasure(organizationId),
  ]);

  return (
    <div className="grid gap-6">
      <h2 className="text-xl font-semibold">{menuItem.name}</h2>
      {items.length === 0 || units.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Add at least one inventory item and unit of measure before building a recipe.
        </p>
      ) : (
        <RecipeIngredientsForm
          menuItemId={menuItemId}
          items={items}
          units={units}
          initialIngredients={
            recipe?.ingredients.map((i) => ({
              itemId: i.itemId,
              unitId: i.unitId,
              quantity: Number(i.quantity),
            })) ?? []
          }
        />
      )}
    </div>
  );
}
