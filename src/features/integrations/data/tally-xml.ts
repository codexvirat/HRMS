// Pure Tally-compatible XML builder, deliberately free of any Prisma/env
// import so it's unit-testable with fixture data (same separation as
// pos/data/order-totals.ts and admin/data/api-key-hash.ts).
//
// BEST-EFFORT NOTE: this follows Tally Prime/ERP9's documented XML *import*
// format (File > Import > Vouchers accepts an <ENVELOPE> with a
// <TALLYMESSAGE> per voucher) from general knowledge of that schema, not
// from a live Tally instance this environment has access to. The envelope/
// header/body scaffolding (<ENVELOPE>, <HEADER>, <BODY>, <IMPORTDATA>,
// <REQUESTDESC>, <REQUESTDATA>, <TALLYMESSAGE>) and per-voucher tags
// (<VOUCHER>, <DATE>, <VOUCHERTYPENAME>, <NARRATION>,
// <ALLLEDGERENTRIES.LIST>, <LEDGERNAME>, <ISDEEMEDPOSITIVE>, <AMOUNT>) match
// Tally's widely-documented voucher-import shape. The one genuinely
// uncertain detail is the ISDEEMEDPOSITIVE/AMOUNT sign convention — Tally
// represents a debit as ISDEEMEDPOSITIVE=Yes with a NEGATIVE amount and a
// credit as ISDEEMEDPOSITIVE=No with a POSITIVE amount; this is applied
// consistently below, but should be verified against a real Tally import
// before relying on it in production.

export interface TallyLedgerLine {
  ledgerName: string;
  debit: number;
  credit: number;
}

export interface TallyVoucherEntry {
  date: Date;
  narration: string;
  lines: TallyLedgerLine[];
}

export interface BuildTallyXmlInput {
  companyName: string;
  vouchers: TallyVoucherEntry[];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Tally's expected date format for voucher import: YYYYMMDD, no separators. */
function formatTallyDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function buildLedgerEntryXml(line: TallyLedgerLine): string {
  const isDebit = line.debit > 0;
  const amount = isDebit ? -line.debit : line.credit;
  return [
    '<ALLLEDGERENTRIES.LIST>',
    `<LEDGERNAME>${escapeXml(line.ledgerName)}</LEDGERNAME>`,
    `<ISDEEMEDPOSITIVE>${isDebit ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>`,
    `<AMOUNT>${amount.toFixed(2)}</AMOUNT>`,
    '</ALLLEDGERENTRIES.LIST>',
  ].join('');
}

function buildVoucherXml(voucher: TallyVoucherEntry, voucherNumber: number): string {
  const ledgerEntries = voucher.lines.map(buildLedgerEntryXml).join('');
  return [
    '<TALLYMESSAGE xmlns:UDF="TallyUDF">',
    '<VOUCHER VCHTYPE="Journal" ACTION="Create">',
    `<DATE>${formatTallyDate(voucher.date)}</DATE>`,
    '<VOUCHERTYPENAME>Journal</VOUCHERTYPENAME>',
    `<VOUCHERNUMBER>${voucherNumber}</VOUCHERNUMBER>`,
    `<NARRATION>${escapeXml(voucher.narration)}</NARRATION>`,
    ledgerEntries,
    '</VOUCHER>',
    '</TALLYMESSAGE>',
  ].join('');
}

/** Builds a full Tally-import-ready XML document for a set of journal-entry-derived vouchers. */
export function buildTallyXml(input: BuildTallyXmlInput): string {
  const messages = input.vouchers
    .map((voucher, index) => buildVoucherXml(voucher, index + 1))
    .join('');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<ENVELOPE>',
    '<HEADER>',
    '<TALLYREQUEST>Import Data</TALLYREQUEST>',
    '</HEADER>',
    '<BODY>',
    '<IMPORTDATA>',
    '<REQUESTDESC>',
    '<REPORTNAME>Vouchers</REPORTNAME>',
    '<STATICVARIABLES>',
    `<SVCURRENTCOMPANY>${escapeXml(input.companyName)}</SVCURRENTCOMPANY>`,
    '</STATICVARIABLES>',
    '</REQUESTDESC>',
    '<REQUESTDATA>',
    messages,
    '</REQUESTDATA>',
    '</IMPORTDATA>',
    '</BODY>',
    '</ENVELOPE>',
  ].join('');
}
