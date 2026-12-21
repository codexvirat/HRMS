import { prisma } from '@/core/infrastructure/db/prisma';
import { getOrganization, parseOrgSettings } from '@/features/admin/data/org-settings';

import { financialYearLabel, parseBillNumber } from './bill-math';
import { canCancelBills } from './bill-permissions';
import type { KotPrinter, KotStation } from './kot';

export interface SnapshotAddon {
  id: string;
  name: string;
  price: number;
}

export interface SnapshotAddonGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  addons: SnapshotAddon[];
}

export interface SnapshotItem {
  id: string;
  categoryId: string;
  name: string;
  shortCode: string | null;
  price: number;
  gstRatePercent: number;
  /** KOT station: the item's override, else its category's; null = unrouted. */
  stationId: string | null;
  variants: { id: string; name: string; price: number }[];
  addonGroups: SnapshotAddonGroup[];
}

export interface BillingSnapshot {
  generatedAt: string;
  organization: { name: string; gstin: string | null; timeZone: string; currency: string };
  device: {
    id: string;
    code: string;
    name: string;
    lastSequence: number;
    fyLabel: string;
    /** Last day-end close synced for this counter (bills before it can't be cancelled). */
    lastCloseAt: string | null;
  } | null;
  permissions: { canCancelBills: boolean };
  categories: { id: string; name: string }[];
  items: SnapshotItem[];
  stations: KotStation[];
  /** Dining tables (POS → Tables) for the table view. */
  tables: { id: string; name: string; capacity: number }[];
  /** Active RECEIPT printer for silent bill printing through the print bridge. */
  receiptPrinter: KotPrinter | null;
}

/**
 * Everything the billing screen needs to keep working offline: available
 * menu items with resolved GST rate, variants and add-on groups, plus the
 * org details printed on the bill. With a deviceId it also returns the
 * highest bill sequence the server has seen for that device this financial
 * year, so a device whose local storage was wiped resumes its series
 * instead of reusing numbers.
 */
export async function getBillingSnapshot(
  organizationId: string,
  deviceId?: string | null,
  role?: string | null,
): Promise<BillingSnapshot> {
  const [organization, categories, items, device, stations, receiptPrinter, tables] =
    await Promise.all([
      getOrganization(organizationId),
      prisma.posMenuCategory.findMany({
        where: { organizationId },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, name: true, stationId: true },
      }),
      prisma.posMenuItem.findMany({
        where: { organizationId, isAvailable: true },
        orderBy: { name: 'asc' },
        include: {
          variants: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
          addonGroups: {
            include: {
              group: {
                include: {
                  addons: {
                    where: { isAvailable: true },
                    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
                  },
                },
              },
            },
          },
        },
      }),
      deviceId
        ? prisma.posBillingDevice.findFirst({ where: { id: deviceId, organizationId } })
        : Promise.resolve(null),
      prisma.posStation.findMany({
        where: { organizationId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: { printer: true },
      }),
      prisma.printerDevice.findFirst({
        where: { organizationId, type: 'RECEIPT', isActive: true },
        orderBy: { name: 'asc' },
      }),
      prisma.posTable.findMany({
        where: { organizationId },
        select: { id: true, name: true, capacity: true },
      }),
    ]);
  const categoryStation = new Map(categories.map((c) => [c.id, c.stationId]));
  const asPrinter = (
    p: { name: string; ipAddress: string; port: number; isActive: boolean } | null,
  ) => (p && p.isActive ? { name: p.name, ipAddress: p.ipAddress, port: p.port } : null);

  const settings = parseOrgSettings(organization.settings);
  const defaultGst = settings.defaultGstRatePercent ?? 0;
  const timeZone = settings.timezone || 'Asia/Kolkata';
  const fyLabel = financialYearLabel(new Date(), timeZone);

  let lastSequence = 0;
  let lastCloseAt: string | null = null;
  if (device) {
    const lastClose = await prisma.posShiftClose.findFirst({
      where: { organizationId, deviceId: device.id },
      orderBy: { closedAt: 'desc' },
      select: { closedAt: true },
    });
    lastCloseAt = lastClose?.closedAt.toISOString() ?? null;
    const bills = await prisma.posOrder.findMany({
      where: {
        organizationId,
        deviceId: device.id,
        billNumber: { startsWith: `${device.code}/${fyLabel}/` },
      },
      select: { billNumber: true },
    });
    for (const bill of bills) {
      const parsed = bill.billNumber ? parseBillNumber(bill.billNumber) : null;
      if (parsed && parsed.sequence > lastSequence) lastSequence = parsed.sequence;
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    organization: {
      name: organization.name,
      gstin: settings.gstin ?? null,
      timeZone,
      currency: settings.currency || 'INR',
    },
    device: device
      ? { id: device.id, code: device.code, name: device.name, lastSequence, fyLabel, lastCloseAt }
      : null,
    permissions: { canCancelBills: canCancelBills(role) },
    categories: categories.map((c) => ({ id: c.id, name: c.name })),
    stations: stations.map((s) => ({ id: s.id, name: s.name, printer: asPrinter(s.printer) })),
    receiptPrinter: asPrinter(receiptPrinter),
    // Natural order: T2 before T10.
    tables: tables.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
    ),
    items: items.map((item) => ({
      id: item.id,
      categoryId: item.categoryId,
      name: item.name,
      shortCode: item.shortCode,
      price: Number(item.price),
      gstRatePercent: item.gstRatePercent != null ? Number(item.gstRatePercent) : defaultGst,
      stationId: item.stationId ?? categoryStation.get(item.categoryId) ?? null,
      variants: item.variants.map((v) => ({ id: v.id, name: v.name, price: Number(v.price) })),
      addonGroups: item.addonGroups
        .map(({ group }) => ({
          id: group.id,
          name: group.name,
          minSelect: group.minSelect,
          maxSelect: group.maxSelect,
          addons: group.addons.map((a) => ({ id: a.id, name: a.name, price: Number(a.price) })),
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    })),
  };
}

/** Next free device code: C1, C2, … */
export async function registerBillingDevice(organizationId: string, name: string) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const count = await prisma.posBillingDevice.count({ where: { organizationId } });
    const code = `C${count + 1 + attempt}`;
    try {
      return await prisma.posBillingDevice.create({
        data: { organizationId, code, name },
        select: { id: true, code: true, name: true },
      });
    } catch {
      // Code taken by a concurrent registration — try the next one.
    }
  }
  throw new Error('Could not allocate a device code.');
}
