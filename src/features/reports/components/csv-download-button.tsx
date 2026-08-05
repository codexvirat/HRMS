'use client';

import { Download } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { toCsv } from '../data/csv-export';

// Client-side blob download — no server round-trip needed since every
// report page already has the rendered rows in hand.
export function CsvDownloadButton({
  filename,
  headers,
  rows,
}: {
  filename: string;
  headers: string[];
  rows: (string | number)[][];
}) {
  function handleDownload() {
    const csv = toCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Button type="button" variant="outline" onClick={handleDownload}>
      <Download />
      Download CSV
    </Button>
  );
}
