// Dependency-free CSV serialization (RFC 4180 quoting) so every report table
// can offer a "Download CSV" button without pulling in a CSV library. Pure
// and framework-free so it runs the same client-side (the download button)
// or, if ever needed, server-side.

function escapeCsvValue(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvValue).join(','));
  return lines.join('\r\n');
}
