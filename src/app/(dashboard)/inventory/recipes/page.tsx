import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getMenuItemsWithRecipeStatus } from '@/features/inventory/data/recipes';

export default async function RecipesPage() {
  const organizationId = await requireActiveOrganizationId();
  const menuItems = await getMenuItemsWithRecipeStatus(organizationId);

  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-sm">
        Attach a recipe to a menu item so completing an order automatically deducts raw materials.
      </p>

      {menuItems.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No menu items yet. Add menu items under Restaurant POS first.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Menu item</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Recipe</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {menuItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.name}</TableCell>
                <TableCell>{item.category.name}</TableCell>
                <TableCell>
                  {item.recipe && item.recipe.ingredients.length > 0 ? (
                    <Badge variant="default">{item.recipe.ingredients.length} ingredients</Badge>
                  ) : (
                    <Badge variant="secondary">Not set</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <Link
                    href={`/inventory/recipes/${item.id}`}
                    className="text-sm font-medium hover:underline"
                  >
                    {item.recipe ? 'Edit recipe' : 'Add recipe'}
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
