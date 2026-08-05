'use server';

import { prisma } from '@/core/infrastructure/db/prisma';

import { resolveMembershipTier } from '../data/tier-math';

export interface CustomerContactUpsert {
  phone: string;
  name?: string | null;
  email?: string | null;
  /** Additional revenue attributed to this contact, in this visit. */
  spendDelta?: number;
  /** Loyalty points earned in this visit. */
  pointsDelta?: number;
}

/**
 * Finds-or-creates a CRM Customer by [organizationId, phone] and credits it
 * with a visit's spend/points, then recomputes its membership tier. This is
 * the single hook target both PMS checkout and POS checkout call into (see
 * their call sites in pms/actions/reservation.action.ts and
 * pos/actions/checkout.action.ts) — the reusable "a paying visit just
 * happened" event for the whole org, independent of which module it came
 * from.
 *
 * Judgment call: Guest.loyaltyPoints (Phase 4, PMS-only) is left completely
 * untouched by this phase. checkOutReservation() still increments it
 * directly, exactly as it did before CRM existed — that's the field the PMS
 * guest-detail UI already renders and whatever Phase 4 tests already cover.
 * Customer is a NEW, separate, org-wide record (phone-keyed, so it can
 * unify a hotel guest and a walk-in restaurant diner who happen to share a
 * phone number) fed *alongside* Guest by this hook, best-effort. The
 * consequence is two loyalty counters that can diverge over time — Guest
 * only ever sees PMS activity, Customer sees PMS + POS — which is
 * intentional: CRM needs one cross-module number, and rewriting/removing
 * Guest.loyaltyPoints to avoid the duplication would mean touching
 * already-shipped, presumably-tested Phase 4 behavior for a Phase 8 feature.
 *
 * Deliberately never throws, for the same reason postPosSaleJournalEntry()
 * and consumeForOrder() don't: a CRM bookkeeping glitch shouldn't block a
 * completed sale or checkout. Silently swallows failures.
 */
export async function upsertCustomerFromContact(
  organizationId: string,
  contact: CustomerContactUpsert,
): Promise<void> {
  const phone = contact.phone?.trim();
  if (!phone) return;

  try {
    const spendDelta = contact.spendDelta ?? 0;
    const pointsDelta = contact.pointsDelta ?? 0;
    const isVisit = spendDelta > 0 || pointsDelta > 0;

    const existing = await prisma.customer.findFirst({
      where: { organizationId, phone },
    });

    const customer = existing
      ? await prisma.customer.update({
          where: { id: existing.id },
          data: {
            name: existing.name ?? (contact.name?.trim() || undefined),
            email: existing.email ?? (contact.email?.trim() || undefined),
            totalSpend: { increment: spendDelta },
            loyaltyPoints: { increment: pointsDelta },
            ...(isVisit ? { visitCount: { increment: 1 } } : {}),
          },
        })
      : await prisma.customer.create({
          data: {
            organizationId,
            phone,
            name: contact.name?.trim() || null,
            email: contact.email?.trim() || null,
            totalSpend: spendDelta,
            loyaltyPoints: pointsDelta,
            visitCount: isVisit ? 1 : 0,
          },
        });

    const tiers = await prisma.membershipTier.findMany({
      where: { organizationId },
      select: { id: true, minPoints: true },
    });
    const tier = resolveMembershipTier(customer.loyaltyPoints, tiers);
    const nextTierId = tier?.id ?? null;
    if (nextTierId !== customer.membershipTierId) {
      await prisma.customer.update({
        where: { id: customer.id },
        data: { membershipTierId: nextTierId },
      });
    }
  } catch (error) {
    console.error('upsertCustomerFromContact failed for phone', phone, error);
  }
}
