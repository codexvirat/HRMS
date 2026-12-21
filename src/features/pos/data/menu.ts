import { prisma } from '@/core/infrastructure/db/prisma';

export function getMenuCategoriesWithItems(organizationId: string) {
  return prisma.posMenuCategory.findMany({
    where: { organizationId },
    orderBy: { sortOrder: 'asc' },
    include: {
      items: {
        orderBy: { name: 'asc' },
        include: {
          variants: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
          addonGroups: { select: { groupId: true } },
        },
      },
    },
  });
}

export function getStations(organizationId: string) {
  return prisma.posStation.findMany({
    where: { organizationId },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { printer: { select: { name: true, ipAddress: true, isActive: true } } },
  });
}

export function getAddonGroups(organizationId: string) {
  return prisma.posAddonGroup.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    include: { addons: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] } },
  });
}

export function getMenuCategoryOptions(organizationId: string) {
  return prisma.posMenuCategory.findMany({
    where: { organizationId },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true },
  });
}

// Client components can't receive Prisma's Decimal instances as props, so
// this converts price to a plain number (see Phase 4's Decimal lesson).
export async function getMenuItemOptions(organizationId: string) {
  const items = await prisma.posMenuItem.findMany({
    where: { organizationId, isAvailable: true },
    orderBy: { name: 'asc' },
    include: { category: { select: { name: true } } },
  });
  return items.map((item) => ({ ...item, price: Number(item.price) }));
}

export async function getPublicMenu(organizationSlug: string) {
  const organization = await prisma.organization.findUnique({
    where: { slug: organizationSlug },
    select: { id: true, name: true },
  });
  if (!organization) return null;

  const categories = await prisma.posMenuCategory.findMany({
    where: { organizationId: organization.id },
    orderBy: { sortOrder: 'asc' },
    include: {
      items: { where: { isAvailable: true }, orderBy: { name: 'asc' } },
    },
  });

  return {
    organizationName: organization.name,
    categories: categories
      .filter((c) => c.items.length > 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        items: c.items.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price: Number(item.price),
        })),
      })),
  };
}
