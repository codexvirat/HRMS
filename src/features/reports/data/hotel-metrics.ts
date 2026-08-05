// Prisma query for the Hotel report — pure occupancy/ADR/RevPAR math lives
// in hotel-math.ts (kept Prisma-free so it can be unit tested directly).

import { prisma } from '@/core/infrastructure/db/prisma';

import type { DateRange } from '../lib/date-range';
import {
  calculateADR,
  calculateOccupancyRate,
  calculateRevPAR,
  nightsBetween,
  nightsOverlap,
} from './hotel-math';

export interface RoomTypeRevenue {
  roomTypeId: string;
  roomTypeName: string;
  revenue: number;
  occupiedNights: number;
}

export interface HotelReport {
  occupancyRate: number;
  adr: number;
  revPar: number;
  occupiedRoomNights: number;
  availableRoomNights: number;
  roomRevenue: number;
  revenueByRoomType: RoomTypeRevenue[];
}

/**
 * Pulls every reservation that was actually occupied (CHECKED_IN or
 * CHECKED_OUT — a CONFIRMED reservation hasn't happened yet, CANCELLED/
 * NO_SHOW never did) and overlaps the requested range, then attributes
 * revenue to the nights that fall inside the range.
 *
 * Revenue source: a checked-out stay has an Invoice (the authoritative
 * total, created at checkout — see checkOutReservation()); a still-checked-in
 * stay doesn't yet, so its revenue is estimated from rateSnapshot × nights.
 * Either way the stay total is prorated across nights so a booking that only
 * partially overlaps the selected range doesn't get credited for nights
 * outside it.
 *
 * availableRoomNights uses the org's *current* room count × days in range —
 * it doesn't reconstruct historical room additions/removals, which this
 * schema has no audit trail for.
 */
export async function getHotelReport(
  organizationId: string,
  dateRange: DateRange,
): Promise<HotelReport> {
  const [totalRooms, reservations] = await Promise.all([
    prisma.room.count({ where: { organizationId } }),
    prisma.reservation.findMany({
      where: {
        organizationId,
        status: { in: ['CHECKED_IN', 'CHECKED_OUT'] },
        checkInDate: { lt: dateRange.to },
        checkOutDate: { gt: dateRange.from },
      },
      include: {
        roomType: { select: { id: true, name: true } },
        invoice: { select: { total: true } },
      },
    }),
  ]);

  let occupiedRoomNights = 0;
  let roomRevenue = 0;
  const byRoomType = new Map<string, { name: string; revenue: number; nights: number }>();

  for (const reservation of reservations) {
    const totalNights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
    const nightsInRange = nightsOverlap(
      reservation.checkInDate,
      reservation.checkOutDate,
      dateRange.from,
      dateRange.to,
    );
    if (nightsInRange <= 0 || totalNights <= 0) continue;

    const stayRevenue = reservation.invoice
      ? Number(reservation.invoice.total)
      : Number(reservation.rateSnapshot) * totalNights;
    const attributedRevenue = (stayRevenue * nightsInRange) / totalNights;

    occupiedRoomNights += nightsInRange;
    roomRevenue += attributedRevenue;

    const entry = byRoomType.get(reservation.roomType.id) ?? {
      name: reservation.roomType.name,
      revenue: 0,
      nights: 0,
    };
    entry.revenue += attributedRevenue;
    entry.nights += nightsInRange;
    byRoomType.set(reservation.roomType.id, entry);
  }

  const daysInRange = Math.max(1, nightsBetween(dateRange.from, dateRange.to));
  const availableRoomNights = totalRooms * daysInRange;

  return {
    occupancyRate: calculateOccupancyRate(occupiedRoomNights, availableRoomNights),
    adr: calculateADR(roomRevenue, occupiedRoomNights),
    revPar: calculateRevPAR(roomRevenue, availableRoomNights),
    occupiedRoomNights,
    availableRoomNights,
    roomRevenue,
    revenueByRoomType: [...byRoomType.entries()]
      .map(([roomTypeId, v]) => ({
        roomTypeId,
        roomTypeName: v.name,
        revenue: v.revenue,
        occupiedNights: v.nights,
      }))
      .sort((a, b) => b.revenue - a.revenue),
  };
}
