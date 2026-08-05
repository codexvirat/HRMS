import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getGuestOptions } from '@/features/pms/data/guests';
import { NewReservationForm } from '@/features/pms/components/new-reservation-form';
import { getRoomOptions, getRoomTypeOptions } from '@/features/pms/data/rooms';

export default async function NewReservationPage() {
  const organizationId = await requireActiveOrganizationId();
  const [guests, roomTypes, rooms] = await Promise.all([
    getGuestOptions(organizationId),
    getRoomTypeOptions(organizationId),
    getRoomOptions(organizationId),
  ]);

  return (
    <div className="grid gap-6">
      <h2 className="text-xl font-semibold">New reservation</h2>
      {guests.length === 0 || roomTypes.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Add at least one guest and one room type with rooms before creating a reservation.
        </p>
      ) : (
        <NewReservationForm guests={guests} roomTypes={roomTypes} rooms={rooms} />
      )}
    </div>
  );
}
