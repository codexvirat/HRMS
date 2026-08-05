import { describe, expect, it } from 'vitest';

import { parseNotificationFilter } from './notification-filter.schema';

describe('parseNotificationFilter', () => {
  it('defaults to showing everything when nothing is passed', () => {
    expect(parseNotificationFilter(undefined)).toEqual({ unreadOnly: false });
  });

  it('turns on unreadOnly for the literal string "true"', () => {
    expect(parseNotificationFilter('true')).toEqual({ unreadOnly: true });
  });

  it('treats any other value as false, not an error', () => {
    expect(parseNotificationFilter('false')).toEqual({ unreadOnly: false });
    expect(parseNotificationFilter('yes')).toEqual({ unreadOnly: false });
    expect(parseNotificationFilter('')).toEqual({ unreadOnly: false });
  });

  it('takes the first value when Next.js hands back an array', () => {
    expect(parseNotificationFilter(['true', 'false'])).toEqual({ unreadOnly: true });
  });
});
