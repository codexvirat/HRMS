'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function QrMenuCard({ menuUrl }: { menuUrl: string }) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL(menuUrl).then(setQrDataUrl);
  }, [menuUrl]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>QR menu</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center gap-4">
        {qrDataUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrDataUrl} alt="QR code linking to the public menu" className="size-32" />
        )}
        <div>
          <p className="text-muted-foreground text-sm">
            Guests can scan this to view your menu without signing in.
          </p>
          <a
            href={menuUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block text-sm font-medium hover:underline"
          >
            {menuUrl}
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
