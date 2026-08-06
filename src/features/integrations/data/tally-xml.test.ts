import { describe, expect, it } from 'vitest';

import { buildTallyXml, type TallyVoucherEntry } from './tally-xml';

const fixtureVouchers: TallyVoucherEntry[] = [
  {
    date: new Date(2026, 0, 15),
    narration: 'Payment received for invoice INV-0001',
    lines: [
      { ledgerName: 'Cash', debit: 1000, credit: 0 },
      { ledgerName: 'Room Revenue', debit: 0, credit: 900 },
      { ledgerName: 'Tax Payable', debit: 0, credit: 100 },
    ],
  },
  {
    date: new Date(2026, 0, 20),
    narration: 'Office supplies & "misc" <expense>',
    lines: [
      { ledgerName: 'General Expense', debit: 250, credit: 0 },
      { ledgerName: 'Bank', debit: 0, credit: 250 },
    ],
  },
];

describe('buildTallyXml', () => {
  const xml = buildTallyXml({ companyName: 'Test Hotel Pvt Ltd', vouchers: fixtureVouchers });

  it('is well-formed XML with a single root ENVELOPE element', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?><ENVELOPE>')).toBe(true);
    expect(xml.endsWith('</ENVELOPE>')).toBe(true);
    // Balanced open/close tags for every element used. Matches "<TAG>" or
    // "<TAG " (an attribute follows) only — not tags like <VOUCHERTYPENAME>
    // that merely start with the same substring as <VOUCHER>.
    for (const tag of ['ENVELOPE', 'HEADER', 'BODY', 'IMPORTDATA', 'TALLYMESSAGE', 'VOUCHER']) {
      const opens = (xml.match(new RegExp(`<${tag}[ >]`, 'g')) ?? []).length;
      const closes = (xml.match(new RegExp(`</${tag}>`, 'g')) ?? []).length;
      expect(opens).toBe(closes);
    }
  });

  it('emits exactly one VOUCHER per journal entry', () => {
    const voucherCount = xml.split('<VOUCHER ').length - 1;
    expect(voucherCount).toBe(fixtureVouchers.length);
  });

  it('includes the ledger names from the journal lines', () => {
    expect(xml).toContain('<LEDGERNAME>Cash</LEDGERNAME>');
    expect(xml).toContain('<LEDGERNAME>Room Revenue</LEDGERNAME>');
    expect(xml).toContain('<LEDGERNAME>Tax Payable</LEDGERNAME>');
    expect(xml).toContain('<LEDGERNAME>General Expense</LEDGERNAME>');
    expect(xml).toContain('<LEDGERNAME>Bank</LEDGERNAME>');
  });

  it('marks debit lines ISDEEMEDPOSITIVE=Yes with a negative amount', () => {
    expect(xml).toContain(
      '<LEDGERNAME>Cash</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-1000.00</AMOUNT>',
    );
  });

  it('marks credit lines ISDEEMEDPOSITIVE=No with a positive amount', () => {
    expect(xml).toContain(
      '<LEDGERNAME>Room Revenue</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>900.00</AMOUNT>',
    );
  });

  it('formats voucher dates as YYYYMMDD', () => {
    expect(xml).toContain('<DATE>20260115</DATE>');
    expect(xml).toContain('<DATE>20260120</DATE>');
  });

  it('escapes special XML characters in narration', () => {
    expect(xml).toContain('&amp;');
    expect(xml).toContain('&quot;misc&quot;');
    expect(xml).toContain('&lt;expense&gt;');
    expect(xml).not.toContain('<expense>');
  });

  it('produces an empty-but-valid document for zero vouchers', () => {
    const empty = buildTallyXml({ companyName: 'Empty Co', vouchers: [] });
    expect(empty).toContain('<REQUESTDATA></REQUESTDATA>');
    expect(empty.split('<VOUCHER ').length - 1).toBe(0);
  });
});
