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
import { deleteRoomType } from '@/features/pms/actions/room-type.action';
import { DeleteButton } from '@/features/pms/components/delete-button';
import { RoomTypeFormDialog } from '@/features/pms/components/room-type-form-dialog';
import { getRoomTypes } from '@/features/pms/data/rooms';

export default async function RoomTypesPage() {
  const organizationId = await requireActiveOrganizationId();
  const roomTypes = await getRoomTypes(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{roomTypes.length} room types</p>
        <RoomTypeFormDialog />
      </div>

      {roomTypes.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No room types yet. Add one to start creating rooms.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Base rate</TableHead>
              <TableHead>Capacity</TableHead>
              <TableHead>Amenities</TableHead>
              <TableHead>Rooms</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roomTypes.map((roomType) => (
              <TableRow key={roomType.id}>
                <TableCell className="font-medium">{roomType.name}</TableCell>
                <TableCell>${Number(roomType.baseRate).toFixed(2)}</TableCell>
                <TableCell>{roomType.capacity}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {roomType.amenities.map((amenity) => (
                      <Badge key={amenity} variant="secondary">
                        {amenity}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>{roomType._count.rooms}</TableCell>
                <TableCell className="text-right">
                  <DeleteButton
                    action={deleteRoomType.bind(null, roomType.id)}
                    confirmMessage={`Delete room type "${roomType.name}"?`}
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
