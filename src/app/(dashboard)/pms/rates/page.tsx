import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { deleteRateOverride } from '@/features/pms/actions/rate-override.action';
import { DeleteButton } from '@/features/pms/components/delete-button';
import { RateOverrideFormDialog } from '@/features/pms/components/rate-override-form-dialog';
import { getRateOverrides } from '@/features/pms/data/rate-overrides';
import { getRoomTypeOptions } from '@/features/pms/data/rooms';

export default async function RatesPage() {
  const organizationId = await requireActiveOrganizationId();
  const [overrides, roomTypes] = await Promise.all([
    getRateOverrides(organizationId),
    getRoomTypeOptions(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          Upcoming date-based rates override the room type&apos;s base rate for that night.
        </p>
        <RateOverrideFormDialog roomTypes={roomTypes} />
      </div>

      {overrides.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No upcoming rate overrides. Nightly rates default to each room type&apos;s base rate.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Room type</TableHead>
              <TableHead>Rate</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overrides.map((override) => (
              <TableRow key={override.id}>
                <TableCell>{new Date(override.date).toLocaleDateString()}</TableCell>
                <TableCell>{override.roomType.name}</TableCell>
                <TableCell>${Number(override.rate).toFixed(2)}</TableCell>
                <TableCell className="text-muted-foreground">{override.reason ?? '—'}</TableCell>
                <TableCell className="text-right">
                  <DeleteButton
                    action={deleteRateOverride.bind(null, override.id)}
                    confirmMessage="Delete this rate override?"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
