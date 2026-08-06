import { describe, expect, it } from 'vitest';

import { printerDeviceSchema } from './printer-device.schema';

describe('printerDeviceSchema', () => {
  it('accepts a valid receipt printer', () => {
    const result = printerDeviceSchema.safeParse({
      name: 'Front desk receipt printer',
      type: 'RECEIPT',
      ipAddress: '192.168.1.50',
      port: 9100,
    });
    expect(result.success).toBe(true);
  });

  it('defaults port to 9100 when omitted', () => {
    const result = printerDeviceSchema.safeParse({
      name: 'Kitchen printer',
      type: 'KITCHEN',
      ipAddress: '10.0.0.5',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.port).toBe(9100);
    }
  });

  it('rejects an out-of-range octet', () => {
    const result = printerDeviceSchema.safeParse({
      name: 'Bad printer',
      type: 'RECEIPT',
      ipAddress: '192.168.1.999',
      port: 9100,
    });
    expect(result.success).toBe(false);
  });

  it('rejects a hostname instead of an IPv4 address', () => {
    const result = printerDeviceSchema.safeParse({
      name: 'Bad printer',
      type: 'RECEIPT',
      ipAddress: 'printer.local',
      port: 9100,
    });
    expect(result.success).toBe(false);
  });

  it('rejects a port outside 1-65535', () => {
    const result = printerDeviceSchema.safeParse({
      name: 'Bad printer',
      type: 'RECEIPT',
      ipAddress: '192.168.1.50',
      port: 70000,
    });
    expect(result.success).toBe(false);
  });

  it('rejects an empty name', () => {
    const result = printerDeviceSchema.safeParse({
      name: '  ',
      type: 'RECEIPT',
      ipAddress: '192.168.1.50',
      port: 9100,
    });
    expect(result.success).toBe(false);
  });
});
