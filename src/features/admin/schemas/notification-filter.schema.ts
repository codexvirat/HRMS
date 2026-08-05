import { z } from 'zod';

// Parses the notifications page's ?unreadOnly= search param — a plain GET
// form like DateRangeFilter, not client state, so this only ever needs to
// handle the string/undefined shape URLSearchParams produces.
export const notificationFilterSchema = z.object({
  unreadOnly: z
    .union([z.literal('true'), z.literal('false'), z.undefined()])
    .transform((value) => value === 'true'),
});
export type NotificationFilter = z.infer<typeof notificationFilterSchema>;

/** Parses a raw ?unreadOnly= value, defaulting to "show everything" on anything unrecognized. */
export function parseNotificationFilter(raw: string | string[] | undefined): NotificationFilter {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = notificationFilterSchema.safeParse({
    unreadOnly: value === 'true' ? 'true' : undefined,
  });
  return parsed.success ? parsed.data : { unreadOnly: false };
}
