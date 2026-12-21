import { describe, expect, it } from 'vitest';

import { addLine, buildLine, setQuantity, type CartLine } from './billing-cart';
import type { SnapshotItem } from './billing-snapshot';
import { bytesToBase64, EscPosWriter, toPrinterText } from './escpos-writer';
import {
  buildBillReceiptBytes,
  buildKotBytes,
  buildKots,
  FALLBACK_STATION,
  markAllSent,
  type KotStation,
} from './kot';

const item = (id: string, name: string, price: number, categoryId: string): SnapshotItem => ({
  id,
  categoryId,
  name,
  shortCode: null,
  price,
  gstRatePercent: 5,
  stationId: null,
  variants: [],
  addonGroups: [],
});
const paneer = item('pbm', 'Paneer Tikka', 250, 'food');
const naan = item('naan', 'Butter Naan', 50, 'food');
const mojito = item('mojito', 'Mojito', 180, 'drinks');
const water = item('water', 'Water', 20, 'misc');

const kitchen: KotStation = {
  id: 'k',
  name: 'Kitchen',
  printer: { name: 'Kitchen printer', ipAddress: '192.168.1.50', port: 9100 },
};
const bar: KotStation = { id: 'b', name: 'Bar', printer: null };
const routes: Record<string, KotStation> = { pbm: kitchen, naan: kitchen, mojito: bar };
const resolve = (menuItemId: string) => routes[menuItemId] ?? null;

const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);

describe('buildKots', () => {
  it('routes each line to its station; unrouted items go to the fallback Kitchen', () => {
    let cart: CartLine[] = [];
    cart = addLine(cart, buildLine(paneer, null, [], 2));
    cart = addLine(cart, buildLine(mojito, null, []));
    cart = addLine(cart, buildLine(water, null, []));
    const kots = buildKots(cart, {}, resolve);
    expect(kots.map((k) => [k.station.name, k.station.id, k.lines.map((l) => l.quantity)])).toEqual(
      [
        ['Bar', 'b', [1]],
        ['Kitchen', 'k', [2]],
        ['Kitchen', FALLBACK_STATION.id, [1]],
      ],
    );
  });

  it('prints only what changed since the last KOT, incl. cancellations', () => {
    let cart: CartLine[] = addLine([], buildLine(paneer, null, [], 2));
    cart = addLine(cart, buildLine(naan, null, [], 4));
    const sent = markAllSent(cart);
    expect(buildKots(cart, sent, resolve)).toEqual([]);

    // +1 paneer, naan 4 → 2, new mojito.
    cart = addLine(cart, buildLine(paneer, null, []));
    cart = setQuantity(cart, cart[1].key, 2);
    cart = addLine(cart, buildLine(mojito, null, []));
    const kots = buildKots(cart, sent, resolve);
    const kitchenLines = kots.find((k) => k.station.id === 'k')!.lines;
    expect(kitchenLines.map((l) => [l.name, l.quantity])).toEqual([
      ['Paneer Tikka', 1],
      ['Butter Naan', -2],
    ]);
    expect(kots.find((k) => k.station.id === 'b')!.lines[0]).toMatchObject({
      name: 'Mojito',
      quantity: 1,
    });
  });

  it('cancels a sent line that was removed from the cart entirely', () => {
    const cart = addLine([], buildLine(naan, null, [], 3));
    const sent = markAllSent(cart);
    const kots = buildKots([], sent, resolve);
    expect(kots).toHaveLength(1);
    expect(kots[0].lines[0]).toMatchObject({ name: 'Butter Naan', quantity: -3 });
  });
});

describe('ESC/POS output', () => {
  const header = {
    kotNumber: 7,
    orderType: 'DINE_IN',
    tableLabel: 'T4',
    counter: 'C1',
    at: new Date('2026-12-21T14:05:00Z'),
    timeZone: 'Asia/Kolkata',
  };

  it('KOT has the station, table, items (large), add-ons and CANCEL lines, and cuts', () => {
    const bytes = buildKotBytes(
      {
        station: kitchen,
        lines: [
          { name: 'Paneer Tikka', variantName: 'Full', addons: ['Extra butter'], quantity: 2 },
          { name: 'Butter Naan', variantName: null, addons: [], quantity: -1 },
        ],
      },
      header,
    );
    const t = text(bytes);
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40);
    expect(t).toContain('KOT #7 - KITCHEN');
    expect(t).toContain('DINE-IN  TABLE T4');
    expect(t).toContain('2 x Paneer Tikka (Full)');
    expect(t).toContain('+ Extra butter');
    expect(t).toContain('CANCEL 1 x Butter Naan');
    expect(t).toContain('07:35 pm');
    expect(Array.from(bytes.slice(-3))).toEqual([0x1d, 0x56, 0x00]);
    expect(t).not.toMatch(/\d+\.\d{2}/); // no prices on a KOT
  });

  it('receipt bytes carry the bill number, GST split and total', () => {
    const t = text(
      buildBillReceiptBytes(
        {
          clientId: '7f1c0d4e-2b7a-4c1e-9a3b-0c2d3e4f5a6b',
          deviceId: 'd',
          billNumber: 'C1/26-27/00009',
          billedAt: '2026-12-21T14:05:00Z',
          type: 'TAKEAWAY',
          lines: [
            {
              menuItemId: 'pbm',
              quantity: 2,
              unitPrice: 250,
              gstRatePercent: 5,
              name: 'Paneer Tikka',
              addons: [],
            },
          ],
          payments: [{ method: 'UPI', amount: 525 }],
          totals: { total: 525, taxAmount: 25, discountAmount: 0, roundOff: 0 },
        },
        { name: 'Cafe ₹ana', gstin: '27ABCDE1234F1Z5', timeZone: 'Asia/Kolkata' },
      ),
    );
    expect(t).toContain('Bill C1/26-27/00009');
    expect(t).toContain('CGST 2.5%');
    expect(t).toContain('TOTAL  Rs.525.00');
    expect(t).toContain('Cafe Rs.ana');
  });

  it('writer helpers: ASCII text, padded pairs, base64', () => {
    expect(toPrinterText('Chai ☕ ₹20')).toBe('Chai  Rs.20');
    const w = new EscPosWriter(20).pair('Total', '99.00');
    expect(text(w.toBytes())).toContain('Total          99.00');
    expect(bytesToBase64(Uint8Array.from([0x1b, 0x40]))).toBe('G0A=');
  });
});
