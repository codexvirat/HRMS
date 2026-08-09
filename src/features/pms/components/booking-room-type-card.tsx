'use client';

import { useActionState, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { submitPublicBooking, type PublicBookingResult } from '../actions/public-booking.action';
import type { BookableRoomType } from '../data/public-booking';

const initialState: PublicBookingResult | null = null;

export function BookingRoomTypeCard({
  slug,
  roomType,
  checkInDate,
  checkOutDate,
  adults,
  childrenCount,
}: {
  slug: string;
  roomType: BookableRoomType;
  checkInDate: string;
  checkOutDate: string;
  adults: string;
  childrenCount: string;
}) {
  const [open, setOpen] = useState(false);
  const action = submitPublicBooking.bind(null, slug);
  const [state, formAction, pending] = useActionState(action, initialState);

  // On success the dialog deliberately stays open, showing the confirmation
  // message below instead of auto-closing — the guest needs to read it.
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>{roomType.name}</span>
          <span className="text-base font-normal">${roomType.baseRate.toFixed(2)} / night</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {roomType.description && (
          <p className="text-muted-foreground text-sm">{roomType.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">Sleeps {roomType.capacity}</Badge>
          {roomType.amenities.slice(0, 4).map((amenity) => (
            <Badge key={amenity} variant="outline">
              {amenity}
            </Badge>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">
          {roomType.availableCount} room{roomType.availableCount === 1 ? '' : 's'} available for
          these dates
        </p>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button className="w-fit">Book this room</Button>} />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Book {roomType.name}</DialogTitle>
            </DialogHeader>

            {state?.success ? (
              <p className="text-sm text-emerald-600 dark:text-emerald-400">
                Your booking is confirmed! We&apos;ve saved it under your name — the property will
                be in touch if anything changes.
              </p>
            ) : (
              <form action={formAction} className="grid gap-4">
                <input type="hidden" name="roomTypeId" value={roomType.id} />
                <input type="hidden" name="checkInDate" value={checkInDate} />
                <input type="hidden" name="checkOutDate" value={checkOutDate} />
                <input type="hidden" name="adults" value={adults} />
                <input type="hidden" name="children" value={childrenCount} />
                {/* Honeypot — real visitors never see or fill this field. */}
                <input
                  type="text"
                  name="company_website"
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                />

                <div className="grid gap-1.5">
                  <Label htmlFor="guestName">Full name</Label>
                  <Input id="guestName" name="guestName" required />
                  {state?.fieldErrors?.guestName && (
                    <p className="text-destructive text-xs">{state.fieldErrors.guestName[0]}</p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="guestEmail">Email</Label>
                    <Input id="guestEmail" name="guestEmail" type="email" required />
                    {state?.fieldErrors?.guestEmail && (
                      <p className="text-destructive text-xs">{state.fieldErrors.guestEmail[0]}</p>
                    )}
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="guestPhone">Phone</Label>
                    <Input id="guestPhone" name="guestPhone" required />
                    {state?.fieldErrors?.guestPhone && (
                      <p className="text-destructive text-xs">{state.fieldErrors.guestPhone[0]}</p>
                    )}
                  </div>
                </div>

                {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
                <DialogFooter>
                  <Button type="submit" disabled={pending} className="w-full">
                    {pending ? 'Booking...' : 'Confirm booking'}
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
