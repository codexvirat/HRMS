import { Button } from '@/components/ui/button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { deleteRoom } from '@/features/pms/actions/room.action';
import { DeleteButton } from '@/components/shared/delete-button';
import { getPropertyOptions } from '@/features/pms/data/properties';
import { RoomFormDialog } from '@/features/pms/components/room-form-dialog';
import { RoomStatusBadge } from '@/features/pms/components/room-status-badge';
import { getRoomTypeOptions, getRooms } from '@/features/pms/data/rooms';

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ propertyId?: string }>;
}) {
  const { propertyId } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const [rooms, roomTypes, properties] = await Promise.all([
    getRooms(organizationId, propertyId),
    getRoomTypeOptions(organizationId),
    getPropertyOptions(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <p className="text-muted-foreground text-sm">{rooms.length} rooms</p>
          {properties.length > 0 && (
            <form method="get" className="flex items-center gap-2">
              <Select name="propertyId" defaultValue={propertyId}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="All properties" />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" variant="outline" size="sm">
                Filter
              </Button>
              {propertyId && (
                <Button type="button" variant="ghost" size="sm" render={<a href="?" />}>
                  Clear
                </Button>
              )}
            </form>
          )}
        </div>
        <RoomFormDialog roomTypes={roomTypes} properties={properties} />
      </div>

      {roomTypes.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          Add a room type first, then add rooms to it.
        </p>
      ) : rooms.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No rooms yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Number</TableHead>
              <TableHead>Floor</TableHead>
              <TableHead>Type</TableHead>
              {properties.length > 0 && <TableHead>Property</TableHead>}
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rooms.map((room) => (
              <TableRow key={room.id}>
                <TableCell className="font-medium">{room.number}</TableCell>
                <TableCell>{room.floor ?? '—'}</TableCell>
                <TableCell>{room.roomType.name}</TableCell>
                {properties.length > 0 && <TableCell>{room.property?.name ?? '—'}</TableCell>}
                <TableCell>
                  <RoomStatusBadge status={room.status} />
                </TableCell>
                <TableCell className="text-right">
                  <DeleteButton
                    action={deleteRoom.bind(null, room.id)}
                    confirmMessage={`Delete room "${room.number}"?`}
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
