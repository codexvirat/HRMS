/**
 * Hourly reconciliation: pull reservations from Aiosell and make sure every
 * one of them exists in the PMS — a safety net for missed/failed webhooks.
 * Missing bookings are created through the exact webhook code path; existing
 * ones that disagree with Aiosell are flagged (needsAttention), never
 * silently rewritten.
 */
import { prisma } from '@/core/infrastructure/db/prisma';
import { addDays, toDateOnly, toIsoDate } from '@/features/pms/data/stay-dates';

import { getAiosellContext, pushAffectedInventory } from '../sync';
import { extractReservationList } from './aiosell.mapper';
import { describeMismatch, toWebhookPayload } from './aiosell.reconcile-diff';
import type { AiosellReservationWebhook } from './aiosell.schema';
import { processAiosellReservation, type AffectedRange } from './aiosell.webhook';

export interface ReconcileSummary {
  configured: boolean;
  fetched: number;
  created: number;
  cancelled: number;
  mismatches: number;
  errors: string[];
}

export async function reconcileAiosell(organizationId: string): Promise<ReconcileSummary> {
  const summary: ReconcileSummary = {
    configured: false,
    fetched: 0,
    created: 0,
    cancelled: 0,
    mismatches: 0,
    errors: [],
  };
  const ctx = await getAiosellContext(organizationId);
  if (!ctx) return summary;
  summary.configured = true;

  const today = toDateOnly(new Date());
  // TODO(aiosell §9): parameter names for the date filter are unconfirmed.
  const windows = [
    { startDate: toIsoDate(today), endDate: toIsoDate(addDays(today, 30)), dateType: 'checkin' },
    { startDate: toIsoDate(addDays(today, -2)), endDate: toIsoDate(today), dateType: 'booking' },
  ];

  const payloads = new Map<string, AiosellReservationWebhook>();
  for (const window of windows) {
    const result = await ctx.client.fetchData('reservation', window);
    if (!result.success) {
      summary.errors.push(`fetch ${window.dateType}: ${result.error ?? 'failed'}`);
      continue;
    }
    for (const item of extractReservationList(result.data)) {
      const payload = toWebhookPayload(item, ctx.credentials.hotelCode);
      if (payload) payloads.set(payload.bookingId, payload);
    }
  }
  summary.fetched = payloads.size;

  const affected: AffectedRange[] = [];
  for (const payload of payloads.values()) {
    try {
      const rows = await prisma.reservation.findMany({
        where: {
          organizationId,
          OR: [
            { externalBookingId: payload.bookingId },
            { externalBookingId: { startsWith: `${payload.bookingId}#` } },
          ],
        },
        include: { roomType: { select: { cmRoomCode: true } } },
      });

      if (rows.length === 0) {
        if (payload.action === 'cancel') continue; // never had it, nothing to do
        const outcome = await processAiosellReservation(organizationId, payload);
        if (outcome.success) {
          summary.created++;
          affected.push(...outcome.affected);
        } else {
          summary.errors.push(`${payload.bookingId}: ${outcome.message}`);
        }
        continue;
      }

      if (
        payload.action === 'cancel' &&
        rows.every((r) => r.status === 'CONFIRMED' || r.status === 'CANCELLED')
      ) {
        // A missed cancel webhook — safe to apply through the same path.
        const outcome = await processAiosellReservation(organizationId, payload);
        if (outcome.affected.length > 0) summary.cancelled++;
        affected.push(...outcome.affected);
        continue;
      }

      const issues = describeMismatch(payload, rows);
      if (issues.length > 0) {
        summary.mismatches++;
        const reason = `Reconcile mismatch: ${issues.join('; ')}`.slice(0, 1000);
        const alreadyFlagged = rows.every((r) => r.needsAttention && r.attentionReason === reason);
        if (!alreadyFlagged) {
          await prisma.reservation.updateMany({
            where: { id: { in: rows.map((r) => r.id) } },
            data: { needsAttention: true, attentionReason: reason },
          });
          await prisma.notification.create({
            data: {
              organizationId,
              type: 'OTA_RECONCILE_MISMATCH',
              title: `OTA booking ${payload.bookingId} differs from Aiosell`,
              message: reason,
              link: `/pms/reservations/${rows[0].id}`,
            },
          });
        }
      }
    } catch (error) {
      summary.errors.push(
        `${payload.bookingId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  await pushAffectedInventory(organizationId, affected);
  return summary;
}
