import { describe, expect, it } from 'vitest';

import bookSample from './__fixtures__/book.sample.json';
import { describeMismatch, toWebhookPayload } from './aiosell.reconcile-diff';

const row = (overrides: Partial<Parameters<typeof describeMismatch>[1][number]> = {}) => ({
  externalBookingId: 'MMT-0001',
  status: 'CONFIRMED',
  checkInDate: new Date('2026-12-20T00:00:00Z'),
  checkOutDate: new Date('2026-12-22T00:00:00Z'),
  roomType: { cmRoomCode: 'DELUXE' },
  ...overrides,
});

describe('toWebhookPayload', () => {
  it('defaults to book, maps a cancelled status to cancel, and fills hotelCode', () => {
    const { action: _a, hotelCode: _h, ...item } = bookSample;
    void _a;
    void _h;
    expect(toWebhookPayload(item, 'H1')).toMatchObject({ action: 'book', hotelCode: 'H1' });
    expect(toWebhookPayload({ ...item, status: 'Cancelled' }, 'H1')?.action).toBe('cancel');
    expect(toWebhookPayload({ ...item, action: 'modify' }, 'H1')?.action).toBe('book');
  });

  it('drops items without a bookingId', () => {
    expect(toWebhookPayload({ checkin: '2026-12-20' }, 'H1')).toBeNull();
    expect(toWebhookPayload(null, 'H1')).toBeNull();
  });
});

describe('describeMismatch', () => {
  const remote = toWebhookPayload(bookSample, 'SANDBOX-PMS')!;

  it('is empty when in sync', () => {
    expect(describeMismatch(remote, [row()])).toEqual([]);
  });

  it('reports date, room-count and room-code differences', () => {
    const issues = describeMismatch(remote, [
      row({ checkOutDate: new Date('2026-12-23T00:00:00Z'), roomType: { cmRoomCode: 'SUITE' } }),
      row({ externalBookingId: 'MMT-0001#2' }),
    ]);
    expect(issues.join(' | ')).toContain('check-out Aiosell 2026-12-22 vs PMS 2026-12-23');
    expect(issues.join(' | ')).toContain('rooms Aiosell 1 vs PMS 2');
    expect(issues.join(' | ')).toContain('room codes');
  });

  it('reports a cancel that the PMS still has active, and vice versa', () => {
    const cancel = toWebhookPayload(
      { ...bookSample, status: 'Cancelled', action: undefined },
      'H',
    )!;
    expect(describeMismatch(cancel, [row({ status: 'CHECKED_IN' })])).toHaveLength(1);
    expect(describeMismatch(remote, [row({ status: 'CANCELLED' })])).toEqual([
      'Aiosell says confirmed, PMS has it cancelled',
    ]);
  });
});
