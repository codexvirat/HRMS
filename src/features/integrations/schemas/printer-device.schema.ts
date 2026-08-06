import { z } from 'zod';

// IPv4 only (dotted-quad, each octet 0-255) — every ESC/POS network printer
// this repo targets is addressed that way on a LAN. Hostnames/IPv6 are
// deliberately out of scope rather than half-validated.
const IPV4_PATTERN =
  /^(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)){3}$/;

export const printerTypeEnum = z.enum(['RECEIPT', 'KITCHEN']);

export const printerDeviceSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  type: printerTypeEnum,
  ipAddress: z.string().trim().regex(IPV4_PATTERN, 'Enter a valid IPv4 address'),
  port: z.coerce
    .number()
    .int('Port must be a whole number')
    .min(1, 'Port must be between 1 and 65535')
    .max(65535, 'Port must be between 1 and 65535')
    .default(9100),
});

export type PrinterDeviceInput = z.infer<typeof printerDeviceSchema>;
