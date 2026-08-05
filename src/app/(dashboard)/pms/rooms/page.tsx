import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { deleteRoom } from '@/features/pms/actions/room.action';
import { DeleteButton } from '@/features/pms/components/delete-button';
import { RoomFormDialog } from '@/features/pms/components/room-form-dialog';
import { RoomStatusBadge } from '@/features/pms/components/room-status-badge';
import { getRoomTypeOptions, getRooms } from '@/features/pms/data/rooms';

export default async function RoomsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [rooms, roomTypes] = await Promise.all([
    getRooms(organizationId),
    getRoomTypeOptions(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{rooms.length} rooms</p>
        <RoomFormDialog roomTypes={roomTypes} />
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
