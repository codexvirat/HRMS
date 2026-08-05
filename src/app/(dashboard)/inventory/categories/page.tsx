import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteInventoryCategory } from '@/features/inventory/actions/category.action';
import { deleteUnitOfMeasure } from '@/features/inventory/actions/unit.action';
import { CategoryFormDialog } from '@/features/inventory/components/category-form-dialog';
import { UnitFormDialog } from '@/features/inventory/components/unit-form-dialog';
import { getInventoryCategories } from '@/features/inventory/data/categories';
import { getUnitsOfMeasure } from '@/features/inventory/data/units';

export default async function InventoryCategoriesPage() {
  const organizationId = await requireActiveOrganizationId();
  const [categories, units] = await Promise.all([
    getInventoryCategories(organizationId),
    getUnitsOfMeasure(organizationId),
  ]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Categories</CardTitle>
          <CategoryFormDialog />
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <p className="text-muted-foreground text-sm">No categories yet.</p>
          ) : (
            <ul className="grid gap-2">
              {categories.map((category) => (
                <li key={category.id} className="flex items-center justify-between text-sm">
                  <span>{category.name}</span>
                  <DeleteButton
                    action={deleteInventoryCategory.bind(null, category.id)}
                    confirmMessage={`Delete category "${category.name}"?`}
                  />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Units of measure</CardTitle>
          <UnitFormDialog />
        </CardHeader>
        <CardContent>
          {units.length === 0 ? (
            <p className="text-muted-foreground text-sm">No units yet.</p>
          ) : (
            <ul className="grid gap-2">
              {units.map((unit) => (
                <li key={unit.id} className="flex items-center justify-between text-sm">
                  <span>
                    {unit.name} ({unit.symbol})
                  </span>
                  <DeleteButton
                    action={deleteUnitOfMeasure.bind(null, unit.id)}
                    confirmMessage={`Delete unit "${unit.name}"?`}
                  />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
