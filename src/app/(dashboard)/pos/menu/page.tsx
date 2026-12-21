import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteButton } from '@/components/shared/delete-button';
import { deleteMenuCategory } from '@/features/pos/actions/menu-category.action';
import { deleteMenuItem } from '@/features/pos/actions/menu-item.action';
import { deleteAddonGroup } from '@/features/pos/actions/menu-billing.action';
import { AddonGroupFormDialog } from '@/features/pos/components/addon-group-form-dialog';
import { MenuItemBillingDialog } from '@/features/pos/components/menu-item-billing-dialog';
import { getOrganization, parseOrgSettings } from '@/features/admin/data/org-settings';
import { Badge } from '@/components/ui/badge';
import { AvailabilityToggle } from '@/features/pos/components/availability-toggle';
import { MenuCategoryFormDialog } from '@/features/pos/components/menu-category-form-dialog';
import { MenuItemFormDialog } from '@/features/pos/components/menu-item-form-dialog';
import { QrMenuCard } from '@/features/pos/components/qr-menu-card';
import { getAddonGroups, getMenuCategoriesWithItems, getStations } from '@/features/pos/data/menu';
import { getPrinterDevices } from '@/features/integrations/data/printer-devices';
import { deleteStation } from '@/features/pos/actions/station.action';
import { CategoryStationSelect } from '@/features/pos/components/category-station-select';
import { StationFormDialog } from '@/features/pos/components/station-form-dialog';
import { siteConfig } from '@/config/site';

export default async function MenuPage() {
  const organizationId = await requireActiveOrganizationId();
  const [categories, organization, addonGroups, org, stations, printers] = await Promise.all([
    getMenuCategoriesWithItems(organizationId),
    prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { slug: true },
    }),
    getAddonGroups(organizationId),
    getOrganization(organizationId),
    getStations(organizationId),
    getPrinterDevices(organizationId),
  ]);
  const stationOptions = stations.map((st) => ({ id: st.id, name: st.name }));
  const printerOptions = printers.map((p) => ({
    id: p.id,
    name: p.name,
    ipAddress: p.ipAddress,
    type: p.type,
  }));
  const defaultGst = parseOrgSettings(org.settings).defaultGstRatePercent ?? 0;
  const groupOptions = addonGroups.map((g) => ({
    id: g.id,
    name: g.name,
    addonCount: g.addons.length,
  }));
  const groupNameById = new Map(addonGroups.map((g) => [g.id, g.name]));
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
                <CardTitle className="flex items-center gap-3">
                  {category.name}
                  <CategoryStationSelect
                    categoryId={category.id}
                    categoryName={category.name}
                    stationId={category.stationId}
                    stations={stationOptions}
                  />
                </CardTitle>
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
                          <p className="flex flex-wrap items-center gap-2 font-medium">
                            {item.name}
                            {item.shortCode && (
                              <Badge variant="outline" className="font-mono">
                                {item.shortCode}
                              </Badge>
                            )}
                            <span className="text-muted-foreground text-xs font-normal">
                              GST{' '}
                              {item.gstRatePercent != null
                                ? `${Number(item.gstRatePercent)}%`
                                : `${defaultGst}% (default)`}
                            </span>
                          </p>
                          {item.description && (
                            <p className="text-muted-foreground text-xs">{item.description}</p>
                          )}
                          {item.variants.length > 0 && (
                            <p className="text-muted-foreground text-xs">
                              Variants:{' '}
                              {item.variants
                                .map((v) => `${v.name} ${Number(v.price).toFixed(2)}`)
                                .join(' · ')}
                            </p>
                          )}
                          {item.addonGroups.length > 0 && (
                            <p className="text-muted-foreground text-xs">
                              Add-ons:{' '}
                              {item.addonGroups
                                .map((g) => groupNameById.get(g.groupId))
                                .filter(Boolean)
                                .join(', ')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span>{Number(item.price).toFixed(2)}</span>
                          <MenuItemBillingDialog
                            item={{
                              id: item.id,
                              name: item.name,
                              price: Number(item.price),
                              shortCode: item.shortCode,
                              gstRatePercent:
                                item.gstRatePercent != null ? Number(item.gstRatePercent) : null,
                              hsnSac: item.hsnSac,
                              variants: item.variants.map((v) => ({
                                name: v.name,
                                price: Number(v.price),
                              })),
                              addonGroupIds: item.addonGroups.map((g) => g.groupId),
                              stationId: item.stationId,
                            }}
                            addonGroups={groupOptions}
                            stations={stationOptions}
                            defaultGstRatePercent={defaultGst}
                          />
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

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>KOT stations</CardTitle>
          <StationFormDialog printers={printerOptions} />
        </CardHeader>
        <CardContent>
          {stations.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No stations yet. Add e.g. &quot;Kitchen&quot; and &quot;Bar&quot; with their printers,
              then pick each category&apos;s station above. KOTs print per station from Billing.
            </p>
          ) : (
            <ul className="grid gap-2">
              {stations.map((st) => (
                <li key={st.id} className="flex items-center justify-between text-sm">
                  <span>
                    <span className="font-medium">{st.name}</span>{' '}
                    <span className="text-muted-foreground text-xs">
                      {st.printer
                        ? `${st.printer.name} · ${st.printer.ipAddress}${st.printer.isActive ? '' : ' (disabled)'}`
                        : 'no printer — prints from the browser'}
                    </span>
                  </span>
                  <span className="flex gap-2">
                    <StationFormDialog
                      station={{ id: st.id, name: st.name, printerId: st.printerId }}
                      printers={printerOptions}
                    />
                    <DeleteButton
                      action={deleteStation.bind(null, st.id)}
                      confirmMessage={`Delete station "${st.name}"? Its categories will have no station.`}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Add-on groups</CardTitle>
          <AddonGroupFormDialog />
        </CardHeader>
        <CardContent>
          {addonGroups.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No add-on groups yet. Create one (e.g. &quot;Extra toppings&quot;), then attach it to
              items via Billing options.
            </p>
          ) : (
            <ul className="grid gap-3">
              {addonGroups.map((group) => (
                <li key={group.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">
                      {group.name}{' '}
                      <span className="text-muted-foreground text-xs font-normal">
                        choose {group.minSelect}–{group.maxSelect === 0 ? 'any' : group.maxSelect}
                      </span>
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {group.addons
                        .map((a) => `${a.name} ${Number(a.price).toFixed(2)}`)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <AddonGroupFormDialog
                      group={{
                        id: group.id,
                        name: group.name,
                        minSelect: group.minSelect,
                        maxSelect: group.maxSelect,
                        addons: group.addons.map((a) => ({ name: a.name, price: Number(a.price) })),
                      }}
                    />
                    <DeleteButton
                      action={deleteAddonGroup.bind(null, group.id)}
                      confirmMessage={`Delete add-on group "${group.name}"? It will be removed from every item.`}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
