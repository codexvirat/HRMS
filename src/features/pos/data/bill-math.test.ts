import { describe, expect, it } from 'vitest';

import {
  computeBill,
  financialYearLabel,
  formatBillNumber,
  parseBillNumber,
  unitPriceFor,
} from './bill-math';

describe('unitPriceFor', () => {
  it('adds add-on prices to the variant/base price', () => {
    expect(unitPriceFor(220, [{ price: 40 }, { price: 25.5 }])).toBe(285.5);
    expect(unitPriceFor(150)).toBe(150);
  });
});

describe('computeBill', () => {
  it('charges GST per line and splits it into CGST + SGST', () => {
    const bill = computeBill([
      { quantity: 2, unitPrice: 150, gstRatePercent: 5 },
      { quantity: 1, unitPrice: 100, gstRatePercent: 18 },
    ]);
    expect(bill.subtotal).toBe(400);
    expect(bill.taxAmount).toBe(33); // 15 + 18
    expect(bill.cgst).toBe(16.5);
    expect(bill.sgst).toBe(16.5);
    expect(bill.taxBreakup).toEqual([
      { gstRatePercent: 5, taxable: 300, tax: 15, cgst: 7.5, sgst: 7.5 },
      { gstRatePercent: 18, taxable: 100, tax: 18, cgst: 9, sgst: 9 },
    ]);
    expect(bill.total).toBe(433);
    expect(bill.roundOff).toBe(0);
  });

  it('applies the discount before tax, spread over lines proportionally', () => {
    const bill = computeBill(
      [
        { quantity: 1, unitPrice: 300, gstRatePercent: 5 },
        { quantity: 1, unitPrice: 100, gstRatePercent: 18 },
      ],
      { type: 'PERCENT', value: 10 },
    );
    expect(bill.discountAmount).toBe(40);
    expect(bill.lines.map((l) => l.discount)).toEqual([30, 10]);
    expect(bill.lines.map((l) => l.taxable)).toEqual([270, 90]);
    expect(bill.taxAmount).toBe(29.7); // 13.5 + 16.2
    expect(bill.total).toBe(390); // 389.7 rounded
    expect(bill.roundOff).toBe(0.3);
  });

  it('allocates an amount discount exactly, absorbing paise drift on the last line', () => {
    const bill = computeBill(
      [
        { quantity: 1, unitPrice: 100, gstRatePercent: 5 },
        { quantity: 1, unitPrice: 100, gstRatePercent: 5 },
        { quantity: 1, unitPrice: 100, gstRatePercent: 5 },
      ],
      { type: 'AMOUNT', value: 10 },
    );
    expect(bill.lines.map((l) => l.discount)).toEqual([3.33, 3.33, 3.34]);
    expect(bill.discountAmount).toBe(10);
    expect(bill.taxableAmount).toBe(290);
  });

  it('caps the discount at the subtotal and ignores non-positive discounts', () => {
    const lines = [{ quantity: 1, unitPrice: 50, gstRatePercent: 5 }];
    expect(computeBill(lines, { type: 'AMOUNT', value: 80 }).total).toBe(0);
    expect(computeBill(lines, { type: 'PERCENT', value: 150 }).discountAmount).toBe(50);
    expect(computeBill(lines, { type: 'AMOUNT', value: -5 }).discountAmount).toBe(0);
  });

  it('rounds to the nearest rupee and records the round off (both directions)', () => {
    const down = computeBill([{ quantity: 1, unitPrice: 99, gstRatePercent: 5 }]); // 103.95
    expect(down.total).toBe(104);
    expect(down.roundOff).toBe(0.05);
    const up = computeBill([{ quantity: 1, unitPrice: 101, gstRatePercent: 5 }]); // 106.05
    expect(up.total).toBe(106);
    expect(up.roundOff).toBe(-0.05);
    expect(
      computeBill([{ quantity: 1, unitPrice: 101, gstRatePercent: 5 }], null, {
        roundToRupee: false,
      }).total,
    ).toBe(106.05);
  });

  it('handles zero-rated items and an empty bill', () => {
    const bill = computeBill([{ quantity: 3, unitPrice: 20, gstRatePercent: 0 }]);
    expect(bill.taxAmount).toBe(0);
    expect(bill.taxBreakup).toEqual([]);
    expect(bill.total).toBe(60);
    expect(computeBill([]).total).toBe(0);
  });
});

describe('bill numbering', () => {
  it('uses the April–March financial year in IST', () => {
    expect(financialYearLabel(new Date('2026-04-01T00:00:00+05:30'))).toBe('26-27');
    expect(financialYearLabel(new Date('2027-03-31T23:59:00+05:30'))).toBe('26-27');
    // 31 Mar 2027 20:00 UTC is already 1 Apr in India.
    expect(financialYearLabel(new Date('2027-03-31T20:00:00Z'))).toBe('27-28');
    expect(financialYearLabel(new Date('2026-12-21T10:00:00Z'))).toBe('26-27');
  });

  it('formats and parses device-series bill numbers', () => {
    const n = formatBillNumber('C1', '26-27', 42);
    expect(n).toBe('C1/26-27/00042');
    expect(n.length).toBeLessThanOrEqual(16);
    expect(parseBillNumber(n)).toEqual({ deviceCode: 'C1', fyLabel: '26-27', sequence: 42 });
    expect(parseBillNumber('junk')).toBeNull();
  });
});
