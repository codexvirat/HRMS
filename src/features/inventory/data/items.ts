import { prisma } from '@/core/infrastructure/db/prisma';

export function getInventoryItems(organizationId: string) {
  return prisma.inventoryItem.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    include: {
      category: { select: { name: true } },
      unit: { select: { name: true, symbol: true } },
      stockLevels: { select: { quantity: true, warehouseId: true } },
    },
  });
}

export function getInventoryItemOptions(organizationId: string) {
  return prisma.inventoryItem.findMany({
    where: { organizationId, isActive: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } },
  });
}

export async function getInventoryItemById(organizationId: string, itemId: string) {
  return prisma.inventoryItem.findFirst({
    where: { id: itemId, organizationId },
    include: {
      category: { select: { name: true } },
      unit: { select: { name: true, symbol: true } },
      stockLevels: { include: { warehouse: { select: { name: true } } } },
    },
  });
}
