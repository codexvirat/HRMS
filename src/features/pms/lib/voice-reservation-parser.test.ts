import { describe, expect, it } from 'vitest';

import { parseReservationVoiceInput } from './voice-reservation-parser';

// Fixed reference date so month/day phrases resolve deterministically
// regardless of when the test suite runs.
const REFERENCE = new Date('2026-01-15T00:00:00');

describe('parseReservationVoiceInput', () => {
  it('extracts adults, children, and an explicit from/to date range', () => {
    const result = parseReservationVoiceInput(
      'book a room for 2 adults and 1 child from august 10th to august 15th',
      REFERENCE,
    );
    expect(result).toEqual({
      adults: 2,
      children: 1,
      checkInDate: '2026-08-10',
      checkOutDate: '2026-08-15',
    });
  });

  it('understands number words for guest counts', () => {
    const result = parseReservationVoiceInput('two adults and three children', REFERENCE);
    expect(result.adults).toBe(2);
    expect(result.children).toBe(3);
  });

  it('falls back to the first two dates in order when there is no from/to marker', () => {
    const result = parseReservationVoiceInput('august 10 through august 15', REFERENCE);
    expect(result.checkInDate).toBe('2026-08-10');
    expect(result.checkOutDate).toBe('2026-08-15');
  });

  it('rolls a date over to next year when it has already passed this year', () => {
    // Reference is Jan 15, 2026; "March 1" this year already exists ahead,
    // but "January 1" has already passed, so it should roll to 2027.
    const result = parseReservationVoiceInput('from january 1st to january 5th', REFERENCE);
    expect(result.checkInDate).toBe('2027-01-01');
    expect(result.checkOutDate).toBe('2027-01-05');
  });

  it('accepts abbreviated month names', () => {
    const result = parseReservationVoiceInput('from aug 10 to aug 15', REFERENCE);
    expect(result.checkInDate).toBe('2026-08-10');
    expect(result.checkOutDate).toBe('2026-08-15');
  });

  it('returns an empty object for text with no recognizable fields', () => {
    const result = parseReservationVoiceInput('hello there, how are you today', REFERENCE);
    expect(result).toEqual({});
  });

  it('extracts only a check-in date when only one date phrase is present', () => {
    const result = parseReservationVoiceInput('checking in on september 3rd', REFERENCE);
    expect(result.checkInDate).toBe('2026-09-03');
    expect(result.checkOutDate).toBeUndefined();
  });

  it('is case-insensitive', () => {
    const result = parseReservationVoiceInput('FROM AUGUST 10 TO AUGUST 15, 2 ADULTS', REFERENCE);
    expect(result.checkInDate).toBe('2026-08-10');
    expect(result.checkOutDate).toBe('2026-08-15');
    expect(result.adults).toBe(2);
  });
});
