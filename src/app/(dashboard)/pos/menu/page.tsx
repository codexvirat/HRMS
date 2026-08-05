import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteButton } from '@/components/shared/delete-button';
import { deleteMenuCategory } from '@/features/pos/actions/menu-category.action';
import { deleteMenuItem } from '@/features/pos/actions/menu-item.action';
import { AvailabilityToggle } from '@/features/pos/components/availability-toggle';
import { MenuCategoryFormDialog } from '@/features/pos/components/menu-category-form-dialog';
import { MenuItemFormDialog } from '@/features/pos/components/menu-item-form-dialog';
import { QrMenuCard } from '@/features/pos/components/qr-menu-card';
import { getMenuCategoriesWithItems } from '@/features/pos/data/menu';
import { siteConfig } from '@/config/site';

export default async function MenuPage() {
  const organizationId = await requireActiveOrganizationId();
  const [categories, organization] = await Promise.all([
    getMenuCategoriesWithItems(organizationId),
    prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { slug: true },
    }),
  ]);
  const menuUrl = `${siteConfig.url}/menu/${organization.slug}`;

  return (
    <div className="grid gap-4">
      <QrMenuCard menuUrl={menuUrl} />

      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{categories.length} categories</p>
        <div className="flex gap-2">
          <MenuCategoryFormDialog />
          <MenuItemFormDialog categories={categories.map((c) => ({ id: c.id, name: c.name }))} />
        </div>
      </div>

      {categories.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No menu categories yet. Add one to start building your menu.
        </p>
      ) : (
        <div className="grid gap-4">
          {categories.map((category) => (
            <Card key={category.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>{category.name}</CardTitle>
                {category.items.length === 0 && (
                  <DeleteButton
                    action={deleteMenuCategory.bind(null, category.id)}
                    confirmMessage={`Delete category "${category.name}"?`}
                  />
                )}
              </CardHeader>
              <CardContent>
                {category.items.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No items in this category.</p>
                ) : (
                  <ul className="grid gap-3">
                    {category.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between text-sm">
                        <div>
                          <p className="font-medium">{item.name}</p>
                          {item.description && (
                            <p className="text-muted-foreground text-xs">{item.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span>${Number(item.price).toFixed(2)}</span>
                          <AvailabilityToggle menuItemId={item.id} isAvailable={item.isAvailable} />
                          <DeleteButton
                            action={deleteMenuItem.bind(null, item.id)}
                            confirmMessage={`Delete "${item.name}"?`}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
