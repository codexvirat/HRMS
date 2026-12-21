'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { Prisma } from '@/generated/prisma/client';

import { addonGroupSchema, menuItemBillingSchema, zipRows } from '../schemas/menu-billing.schema';
import type { ActionResult } from './action-result';

function flatErrors(error: { issues: { path: PropertyKey[]; message: string }[] }) {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || 'form';
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/**
 * Saves an item's billing options: short code, GST rate (blank = org
 * default), HSN/SAC, variants (replaced wholesale — old bills keep their
 * own variant-name snapshot) and attached add-on groups.
 */
export async function updateMenuItemBilling(
  menuItemId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const item = await prisma.posMenuItem.findFirst({ where: { id: menuItemId, organizationId } });
  if (!item) return { success: false, error: 'Menu item not found.' };

  const parsed = menuItemBillingSchema.safeParse({
    shortCode: formData.get('shortCode') ?? '',
    gstRatePercent: formData.get('gstRatePercent') ?? '',
    hsnSac: formData.get('hsnSac') ?? '',
    variants: zipRows(formData.getAll('variantName'), formData.getAll('variantPrice')),
    addonGroupIds: formData.getAll('addonGroupId').map(String),
    stationId: formData.get('stationId') ?? '',
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: flatErrors(parsed.error),
    };
  }
  const data = parsed.data;

  const groups = await prisma.posAddonGroup.count({
    where: { organizationId, id: { in: data.addonGroupIds } },
  });
  if (groups !== data.addonGroupIds.length) {
    return { success: false, error: 'One of the add-on groups no longer exists.' };
  }
  if (
    data.stationId &&
    !(await prisma.posStation.findFirst({ where: { id: data.stationId, organizationId } }))
  ) {
    return { success: false, error: 'Station not found.' };
  }

  try {
    await prisma.$transaction([
      prisma.posMenuItem.update({
        where: { id: menuItemId },
        data: {
          shortCode: data.shortCode || null,
          gstRatePercent: data.gstRatePercent,
          hsnSac: data.hsnSac || null,
          stationId: data.stationId,
        },
      }),
      prisma.posMenuItemVariant.deleteMany({ where: { menuItemId } }),
      prisma.posMenuItemVariant.createMany({
        data: data.variants.map((v, i) => ({
          organizationId,
          menuItemId,
          name: v.name,
          price: v.price,
          sortOrder: i,
        })),
      }),
      prisma.posMenuItemAddonGroup.deleteMany({ where: { menuItemId } }),
      prisma.posMenuItemAddonGroup.createMany({
        data: data.addonGroupIds.map((groupId) => ({ menuItemId, groupId })),
      }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        error: 'That short code is already used by another item.',
        fieldErrors: { shortCode: ['Already used by another item.'] },
      };
    }
    throw error;
  }

  revalidatePath('/pos/menu');
  return { success: true };
}

/** Creates (no `id`) or updates an add-on group; its add-ons are replaced wholesale. */
export async function saveAddonGroup(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const id = String(formData.get('id') ?? '') || null;

  const parsed = addonGroupSchema.safeParse({
    name: formData.get('name') ?? '',
    minSelect: formData.get('minSelect') || 0,
    maxSelect: formData.get('maxSelect') || 0,
    addons: zipRows(formData.getAll('addonName'), formData.getAll('addonPrice')),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: flatErrors(parsed.error),
    };
  }
  const data = parsed.data;

  if (id) {
    const group = await prisma.posAddonGroup.findFirst({ where: { id, organizationId } });
    if (!group) return { success: false, error: 'Add-on group not found.' };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const group = id
        ? await tx.posAddonGroup.update({
            where: { id },
            data: { name: data.name, minSelect: data.minSelect, maxSelect: data.maxSelect },
          })
        : await tx.posAddonGroup.create({
            data: {
              organizationId,
              name: data.name,
              minSelect: data.minSelect,
              maxSelect: data.maxSelect,
            },
          });
      await tx.posAddon.deleteMany({ where: { groupId: group.id } });
      await tx.posAddon.createMany({
        data: data.addons.map((a, i) => ({
          organizationId,
          groupId: group.id,
          name: a.name,
          price: a.price,
          sortOrder: i,
        })),
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        error: 'An add-on group with this name already exists.',
        fieldErrors: { name: ['Already exists.'] },
      };
    }
    throw error;
  }

  revalidatePath('/pos/menu');
  return { success: true };
}

export async function deleteAddonGroup(groupId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const { count } = await prisma.posAddonGroup.deleteMany({
    where: { id: groupId, organizationId },
  });
  if (count === 0) return { success: false, error: 'Add-on group not found.' };
  revalidatePath('/pos/menu');
  return { success: true };
}
