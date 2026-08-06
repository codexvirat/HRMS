import { describe, expect, it } from 'vitest';

import { buildKotEscPos, buildReceiptEscPos, type EscPosOrderInput } from './escpos';

const ESC = 0x1b;
const GS = 0x1d;

const sampleOrder: EscPosOrderInput = {
  orderId: 'clx1234567890abcdef',
  orderType: 'DINE_IN',
  tableNames: 'Table 4',
  customerName: 'Jane Doe',
  items: [
    { quantity: 2, unitPrice: 5.5, name: 'Cheeseburger' },
    { quantity: 1, unitPrice: 3, name: 'Fries', notes: 'No salt' },
  ],
  subtotal: 14,
  discountAmount: 1,
  tipAmount: 2,
  taxAmount: 1.3,
  total: 16.3,
};

function includesSubsequence(haystack: Buffer, needle: number[]): boolean {
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

describe('buildReceiptEscPos', () => {
  it('starts with the ESC @ initialize command', () => {
    const buffer = buildReceiptEscPos(sampleOrder);
    expect(buffer[0]).toBe(ESC);
    expect(buffer[1]).toBe(0x40);
  });

  it('contains the GS V 0 full-cut command', () => {
    const buffer = buildReceiptEscPos(sampleOrder);
    expect(includesSubsequence(buffer, [GS, 0x56, 0x00])).toBe(true);
  });

  it('contains bold-on/bold-off around the total line', () => {
    const buffer = buildReceiptEscPos(sampleOrder);
    expect(includesSubsequence(buffer, [ESC, 0x45, 0x01])).toBe(true);
    expect(includesSubsequence(buffer, [ESC, 0x45, 0x00])).toBe(true);
  });

  it('renders item names and the total as ASCII text', () => {
    const buffer = buildReceiptEscPos(sampleOrder);
    const text = buffer.toString('ascii');
    expect(text).toContain('Cheeseburger');
    expect(text).toContain('Total: 16.30');
  });

  it('strips non-ASCII characters rather than emitting raw bytes', () => {
    const buffer = buildReceiptEscPos({
      ...sampleOrder,
      items: [{ quantity: 1, unitPrice: 1, name: 'Café Latte' }],
    });
    const text = buffer.toString('ascii');
    expect(text).toContain('Caf');
    expect(text).not.toContain('é');
  });
});

describe('buildKotEscPos', () => {
  it('starts with ESC @ and ends with a cut command', () => {
    const buffer = buildKotEscPos(sampleOrder);
    expect(buffer[0]).toBe(ESC);
    expect(buffer[1]).toBe(0x40);
    expect(includesSubsequence(buffer, [GS, 0x56, 0x00])).toBe(true);
  });

  it('includes item notes but never prices', () => {
    const buffer = buildKotEscPos(sampleOrder);
    const text = buffer.toString('ascii');
    expect(text).toContain('No salt');
    expect(text).not.toContain('5.50');
    expect(text).not.toContain('16.30');
  });

  it('is labeled as a kitchen order ticket', () => {
    const buffer = buildKotEscPos(sampleOrder);
    expect(buffer.toString('ascii')).toContain('KITCHEN ORDER TICKET');
  });
});
