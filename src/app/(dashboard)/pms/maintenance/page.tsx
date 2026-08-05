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
import { MaintenancePriorityBadge } from '@/features/pms/components/maintenance-priority-badge';
import { MaintenanceTicketFormDialog } from '@/features/pms/components/maintenance-ticket-form-dialog';
import { ResolveTicketButton } from '@/features/pms/components/resolve-ticket-button';
import { getMaintenanceTickets } from '@/features/pms/data/maintenance';
import { getRoomOptions } from '@/features/pms/data/rooms';

export default async function MaintenancePage() {
  const organizationId = await requireActiveOrganizationId();
  const [tickets, rooms] = await Promise.all([
    getMaintenanceTickets(organizationId),
    getRoomOptions(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{tickets.length} tickets</p>
        <MaintenanceTicketFormDialog rooms={rooms} />
      </div>

      {tickets.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No maintenance tickets.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Room</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.map((ticket) => (
              <TableRow key={ticket.id}>
                <TableCell>Room {ticket.room.number}</TableCell>
                <TableCell className="font-medium">{ticket.title}</TableCell>
                <TableCell>
                  <MaintenancePriorityBadge priority={ticket.priority} />
                </TableCell>
                <TableCell>
                  <Badge variant={ticket.status === 'RESOLVED' ? 'secondary' : 'outline'}>
                    {ticket.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {ticket.status !== 'RESOLVED' && <ResolveTicketButton ticketId={ticket.id} />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
