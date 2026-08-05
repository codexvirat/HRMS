import { describe, expect, it } from 'vitest';

import { toCsv } from './csv-export';

describe('toCsv', () => {
  it('joins headers and rows with commas and CRLF line endings', () => {
    const csv = toCsv(
      ['Name', 'Amount'],
      [
        ['Room charge', 100],
        ['Tax', 18],
      ],
    );
    expect(csv).toBe('Name,Amount\r\nRoom charge,100\r\nTax,18');
  });

  it('quotes and escapes a value containing a comma and a quote', () => {
    const csv = toCsv(['Description'], [['Acme, "Best" Hotel']]);
    expect(csv).toBe('Description\r\n"Acme, ""Best"" Hotel"');
  });

  it('quotes values containing newlines', () => {
    const csv = toCsv(['Notes'], [['line one\nline two']]);
    expect(csv).toBe('Notes\r\n"line one\nline two"');
  });

  it('leaves plain values unquoted', () => {
    const csv = toCsv(['A', 'B'], [[1, 'plain']]);
    expect(csv).toBe('A,B\r\n1,plain');
  });

  it('returns just the header row when there are no rows', () => {
    expect(toCsv(['A', 'B'], [])).toBe('A,B');
  });
});
