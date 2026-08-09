'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/** Same pattern as QrMenuCard (pos/components) — a scannable link to a public, unauthenticated page. */
export function BookingLinkCard({ bookingUrl }: { bookingUrl: string }) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL(bookingUrl).then(setQrDataUrl);
  }, [bookingUrl]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Online booking</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center gap-4">
        {qrDataUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt="QR code linking to the public booking page"
            className="size-32"
          />
        )}
        <div>
          <p className="text-muted-foreground text-sm">
            Share this link (or QR code) so guests can check availability and book directly, without
            signing in.
          </p>
          <a
            href={bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block text-sm font-medium hover:underline"
          >
            {bookingUrl}
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
