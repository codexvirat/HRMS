import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BookingRoomTypeCard } from '@/features/pms/components/booking-room-type-card';
import {
  getAvailableRoomTypesForRange,
  getOrgBySlugForBooking,
} from '@/features/pms/data/public-booking';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const org = await getOrgBySlugForBooking(slug);
  return { title: org ? `Book a stay — ${org.name}` : 'Book a stay' };
}

export default async function PublicBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    checkIn?: string;
    checkOut?: string;
    adults?: string;
    children?: string;
  }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const org = await getOrgBySlugForBooking(slug);

  if (!org) {
    notFound();
  }

  const adults = sp.adults ?? '1';
  const childrenCount = sp.children ?? '0';
  const showResults = Boolean(sp.checkIn && sp.checkOut);
  const roomTypes =
    showResults && sp.checkIn && sp.checkOut
      ? await getAvailableRoomTypesForRange(org.id, new Date(sp.checkIn), new Date(sp.checkOut))
      : [];

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">{org.name}</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Book your stay directly — no account needed.
      </p>

      <form method="get" className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="grid gap-1.5">
          <Label htmlFor="checkIn">Check-in</Label>
          <Input id="checkIn" name="checkIn" type="date" defaultValue={sp.checkIn} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="checkOut">Check-out</Label>
          <Input id="checkOut" name="checkOut" type="date" defaultValue={sp.checkOut} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="adults">Adults</Label>
          <Input id="adults" name="adults" type="number" min="1" defaultValue={adults} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="children">Children</Label>
          <Input id="children" name="children" type="number" min="0" defaultValue={childrenCount} />
        </div>
        <Button type="submit" className="col-span-2 sm:col-span-4">
          Check availability
        </Button>
      </form>

      {showResults && (
        <div className="mt-8 grid gap-4">
          {roomTypes.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No rooms are available for these dates. Try a different date range.
            </p>
          ) : (
            roomTypes.map((roomType) => (
              <BookingRoomTypeCard
                key={roomType.id}
                slug={slug}
                roomType={roomType}
                checkInDate={sp.checkIn!}
                checkOutDate={sp.checkOut!}
                adults={adults}
                childrenCount={childrenCount}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
