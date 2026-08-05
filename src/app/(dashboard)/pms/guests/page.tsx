import Link from 'next/link';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { GuestFormDialog } from '@/features/pms/components/guest-form-dialog';
import { getGuests } from '@/features/pms/data/guests';

export default async function GuestsPage() {
  const organizationId = await requireActiveOrganizationId();
  const guests = await getGuests(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{guests.length} guests</p>
        <GuestFormDialog />
      </div>

      {guests.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No guests yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Loyalty points</TableHead>
              <TableHead>Reservations</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {guests.map((guest) => (
              <TableRow key={guest.id}>
                <TableCell className="font-medium">
                  <Link href={`/pms/guests/${guest.id}`} className="hover:underline">
                    {guest.name}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {guest.email || guest.phone || '—'}
                </TableCell>
                <TableCell>{guest.loyaltyPoints}</TableCell>
                <TableCell>{guest._count.reservations}</TableCell>
                <TableCell>
                  {guest.blacklisted ? (
                    <Badge variant="destructive">Blacklisted</Badge>
                  ) : (
                    <Badge variant="secondary">Active</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
