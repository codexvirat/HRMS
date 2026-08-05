import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { HousekeepingTaskCard } from '@/features/pms/components/housekeeping-task-card';
import { getHousekeepingTasks } from '@/features/pms/data/housekeeping';

export default async function HousekeepingPage() {
  const organizationId = await requireActiveOrganizationId();
  const tasks = await getHousekeepingTasks(organizationId);

  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-sm">{tasks.length} rooms need attention</p>

      {tasks.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          Nothing to clean right now.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tasks.map((task) => (
            <HousekeepingTaskCard
              key={task.id}
              taskId={task.id}
              roomNumber={task.room.number}
              floor={task.room.floor}
              status={task.status}
            />
          ))}
        </div>
      )}
    </div>
  );
}
