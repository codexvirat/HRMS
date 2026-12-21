import { describe, expect, it } from 'vitest';

import bookSample from './__fixtures__/book.sample.json';
import bookSandbox from './__fixtures__/book.sandbox.json';
import {
  buildInventoryPush,
  buildRatesPush,
  chunk,
  ratePlanSeries,
  compressDailySeries,
  extractReservationList,
  noShowChannel,
  mapBookingPayload,
  parseAiosellDate,
} from './aiosell.mapper';
import { aiosellReservationWebhookSchema } from './aiosell.schema';

const codes = new Map([
  ['DELUXE', 'rt-deluxe'],
  ['SUITE', 'rt-suite'],
]);
const parse = (payload: unknown) => aiosellReservationWebhookSchema.parse(payload);

describe('compressDailySeries', () => {
  it('merges consecutive days with the same value into inclusive ranges', () => {
    expect(
      compressDailySeries([
        { date: '2026-12-20', value: 3 },
        { date: '2026-12-21', value: 3 },
        { date: '2026-12-22', value: 2 },
        { date: '2026-12-23', value: 3 },
      ]),
    ).toEqual([
      { startDate: '2026-12-20', endDate: '2026-12-21', value: 3 },
      { startDate: '2026-12-22', endDate: '2026-12-22', value: 2 },
      { startDate: '2026-12-23', endDate: '2026-12-23', value: 3 },
    ]);
  });

  it('does not merge across a gap, and sorts unsorted input', () => {
    expect(
      compressDailySeries([
        { date: '2026-12-25', value: 1 },
        { date: '2026-12-20', value: 1 },
      ]),
    ).toEqual([
      { startDate: '2026-12-20', endDate: '2026-12-20', value: 1 },
      { startDate: '2026-12-25', endDate: '2026-12-25', value: 1 },
    ]);
  });

  it('merges across a month and year boundary', () => {
    expect(
      compressDailySeries([
        { date: '2026-12-31', value: 4 },
        { date: '2027-01-01', value: 4 },
      ]),
    ).toEqual([{ startDate: '2026-12-31', endDate: '2027-01-01', value: 4 }]);
  });
});

describe('buildInventoryPush / buildRatesPush', () => {
  it('groups room types that share a date span into one update', () => {
    const push = buildInventoryPush('SANDBOX-PMS', [
      {
        roomCode: 'DELUXE',
        days: [
          { date: '2026-12-20', available: 3 },
          { date: '2026-12-21', available: 3 },
        ],
      },
      {
        roomCode: 'SUITE',
        days: [
          { date: '2026-12-20', available: 1 },
          { date: '2026-12-21', available: 1 },
        ],
      },
    ]);
    expect(push).toEqual({
      hotelCode: 'SANDBOX-PMS',
      updates: [
        {
          startDate: '2026-12-20',
          endDate: '2026-12-21',
          rooms: [
            { roomCode: 'DELUXE', available: 3 },
            { roomCode: 'SUITE', available: 1 },
          ],
        },
      ],
    });
  });

  it('builds the documented rates payload', () => {
    const push = buildRatesPush('SANDBOX-PMS', [
      {
        roomCode: 'DELUXE',
        rateplanCode: 'EP',
        days: [
          { date: '2026-12-20', rate: 3500 },
          { date: '2026-12-21', rate: 3500 },
          { date: '2026-12-22', rate: 3500 },
        ],
      },
    ]);
    expect(push).toEqual({
      hotelCode: 'SANDBOX-PMS',
      updates: [
        {
          startDate: '2026-12-20',
          endDate: '2026-12-22',
          rates: [{ roomCode: 'DELUXE', rateplanCode: 'EP', rate: 3500 }],
        },
      ],
    });
  });

  it('expands one nightly series into a series per rate plan with add-ons', () => {
    const series = ratePlanSeries(
      'executive',
      [
        { code: 'executive-s-ep', adjustment: -300 },
        { code: 'executive-d-cp', adjustment: 400.5 },
        { code: 'cheap', adjustment: -5000 },
      ],
      [
        { date: '2026-12-20', rate: 3000 },
        { date: '2026-12-21', rate: 3500 },
      ],
    );
    expect(series.map((s) => [s.rateplanCode, s.days.map((d) => d.rate)])).toEqual([
      ['executive-s-ep', [2700, 3200]],
      ['executive-d-cp', [3400.5, 3900.5]],
      ['cheap', [0, 0]], // never negative
    ]);
    expect(series.every((s) => s.roomCode === 'executive')).toBe(true);
  });

  it('chunks updates', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});

describe('mapBookingPayload', () => {
  it('maps a single-room book payload onto reservation data', () => {
    const result = mapBookingPayload(parse(bookSample), codes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { booking } = result;
    expect(booking.checkInDate.toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(booking.checkOutDate.toISOString()).toBe('2026-12-22T00:00:00.000Z');
    expect(booking.guest).toEqual({
      name: 'Asha Rao',
      email: 'asha.rao@example.com',
      phone: '+919876543210',
    });
    expect(booking).toMatchObject({
      channelName: 'MakeMyTrip',
      cmBookingId: 'AIO-778899',
      payAtHotel: false,
      notes: 'Late check-in',
      otaAmountBeforeTax: 7200,
      otaTax: 864,
      otaAmountAfterTax: 8064,
    });
    expect(booking.rooms).toEqual([
      {
        externalBookingId: 'MMT-0001',
        roomCode: 'DELUXE',
        roomTypeId: 'rt-deluxe',
        ratePlanCode: 'EP',
        adults: 2,
        children: 1,
        rateSnapshot: 3600, // average of 3500 and 3700
        isPrimary: true,
      },
    ]);
  });

  it('creates one row per room with #n suffixes for multi-room bookings', () => {
    const result = mapBookingPayload(
      parse({
        ...bookSample,
        rooms: [
          bookSample.rooms[0],
          { roomCode: 'suite', prices: [{ sellRate: 9000 }] }, // case-insensitive
          { roomCode: 'DELUXE', occupancy: { adults: 1 } },
        ],
      }),
      codes,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.booking.rooms.map((r) => [r.externalBookingId, r.roomTypeId, r.isPrimary]),
    ).toEqual([
      ['MMT-0001', 'rt-deluxe', true],
      ['MMT-0001#2', 'rt-suite', false],
      ['MMT-0001#3', 'rt-deluxe', false],
    ]);
    expect(result.booking.rooms[1].rateSnapshot).toBe(9000);
    // No prices: falls back to amountBeforeTax / (nights × rooms) = 7200 / (2 × 3)
    expect(result.booking.rooms[2].rateSnapshot).toBe(1200);
  });

  it('averages prices and rounds to 2 decimals', () => {
    const result = mapBookingPayload(
      parse({
        ...bookSample,
        rooms: [
          {
            roomCode: 'DELUXE',
            prices: [{ sellRate: 1000 }, { sellRate: 1000 }, { sellRate: 1001 }],
          },
        ],
      }),
      codes,
    );
    expect(result.ok && result.booking.rooms[0].rateSnapshot).toBe(1000.33);
  });

  it('fails with the unmapped codes when a room code is unknown', () => {
    const result = mapBookingPayload(
      parse({ ...bookSample, rooms: [bookSample.rooms[0], { roomCode: 'VILLA' }] }),
      codes,
    );
    expect(result).toMatchObject({ ok: false, unmappedRoomCodes: ['VILLA'] });
  });

  it('rejects missing/invalid dates and empty rooms', () => {
    expect(mapBookingPayload(parse({ ...bookSample, checkin: undefined }), codes).ok).toBe(false);
    expect(mapBookingPayload(parse({ ...bookSample, checkout: '2026-12-19' }), codes).ok).toBe(
      false,
    );
    expect(mapBookingPayload(parse({ ...bookSample, rooms: [] }), codes).ok).toBe(false);
  });

  it('falls back to the room guest name, then a placeholder', () => {
    const noGuest = mapBookingPayload(parse({ ...bookSample, guest: undefined }), codes);
    expect(noGuest.ok && noGuest.booking.guest.name).toBe('Asha Rao');
    const nothing = mapBookingPayload(
      parse({ ...bookSample, guest: undefined, rooms: [{ roomCode: 'DELUXE' }] }),
      codes,
    );
    expect(nothing.ok && nothing.booking.guest).toEqual({
      name: 'OTA guest',
      email: null,
      phone: null,
    });
  });
});

describe('real Aiosell sandbox payload', () => {
  it('parses and maps, tolerating nulls and undocumented fields', () => {
    const result = mapBookingPayload(parse(bookSandbox), new Map([['EXECUTIVE', 'rt-exec']]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.booking).toMatchObject({
      channelName: 'Direct',
      cmBookingId: null,
      payAtHotel: true,
      notes: null,
      otaAmountBeforeTax: null,
      otaAmountAfterTax: 480000,
      guest: { name: 'Test Guest', email: null, phone: null },
    });
    expect(result.booking.rooms).toEqual([
      expect.objectContaining({
        externalBookingId: 'Sanb0278c083927',
        roomTypeId: 'rt-exec',
        ratePlanCode: 'executive-d-ep',
        adults: 2,
        rateSnapshot: 480000,
      }),
    ]);
  });
});

describe('helpers', () => {
  it('parseAiosellDate accepts date and datetime strings, rejects junk', () => {
    expect(parseAiosellDate('2026-12-20')?.toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(parseAiosellDate('2026-12-20 14:00:00')?.toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(parseAiosellDate('2026-02-30')).toBeNull();
    expect(parseAiosellDate('20/12/2026')).toBeNull();
    expect(parseAiosellDate(undefined)).toBeNull();
  });

  it('noShowChannel maps OTA names to the channels Aiosell supports', () => {
    expect(noShowChannel('Booking.com')).toBe('booking.com');
    expect(noShowChannel('BookingCom')).toBe('booking.com');
    expect(noShowChannel('MakeMyTrip')).toBe('gommt');
    expect(noShowChannel('Goibibo')).toBe('gommt');
    expect(noShowChannel('MMT')).toBe('gommt');
    expect(noShowChannel('Agoda')).toBeNull();
    expect(noShowChannel(null)).toBeNull();
  });

  it('extractReservationList finds the array in the common envelopes', () => {
    expect(extractReservationList([1])).toEqual([1]);
    expect(extractReservationList({ data: [1] })).toEqual([1]);
    expect(extractReservationList({ reservations: [1] })).toEqual([1]);
    expect(extractReservationList({ data: { reservations: [1] } })).toEqual([1]);
    expect(extractReservationList({ success: true })).toEqual([]);
  });
});
