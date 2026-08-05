import { prisma } from '@/core/infrastructure/db/prisma';

export function getMenuItemsWithRecipeStatus(organizationId: string) {
  return prisma.posMenuItem.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    include: {
      category: { select: { name: true } },
      recipe: { include: { ingredients: true } },
    },
  });
}

export function getRecipeByMenuItemId(organizationId: string, menuItemId: string) {
  return prisma.recipe.findFirst({
    where: { organizationId, menuItemId },
    include: { ingredients: { include: { item: true, unit: true } } },
  });
}
