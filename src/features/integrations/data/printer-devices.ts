import { prisma } from '@/core/infrastructure/db/prisma';

export function getPrinterDevices(organizationId: string) {
  return prisma.printerDevice.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
  });
}

export function getActivePrinterDevices(organizationId: string) {
  return prisma.printerDevice.findMany({
    where: { organizationId, isActive: true },
    orderBy: { name: 'asc' },
  });
}

export function getPrinterDeviceById(organizationId: string, id: string) {
  return prisma.printerDevice.findFirst({ where: { id, organizationId } });
}
