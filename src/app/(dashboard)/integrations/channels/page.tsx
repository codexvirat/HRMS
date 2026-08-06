import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { ChannelConnectionFormDialog } from '@/features/integrations/components/channel-connection-form-dialog';
import { ChannelConnectionRowActions } from '@/features/integrations/components/channel-connection-row-actions';
import { CHANNEL_LABELS } from '@/features/integrations/data/channel-labels';
import { getChannelConnections } from '@/features/integrations/data/channel-connections';

const STATUS_VARIANT = {
  NOT_CONNECTED: 'outline',
  CONNECTED: 'secondary',
  ERROR: 'destructive',
} as const;

const ALL_CHANNELS = Object.keys(CHANNEL_LABELS) as (keyof typeof CHANNEL_LABELS)[];

export default async function IntegrationsChannelsPage() {
  const organizationId = await requireActiveOrganizationId();
  const connections = await getChannelConnections(organizationId);

  const registeredChannels = new Set(connections.map((c) => c.channel));
  const availableChannels = ALL_CHANNELS.filter((channel) => !registeredChannels.has(channel));

  return (
    <div className="grid gap-6">
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground text-sm">
            Every OTA channel except Manual requires a partner API application (Booking.com, Airbnb,
            Expedia, Agoda, and Goibibo all gate their channel-manager APIs behind a business
            partnership process, not self-serve signup) — connecting one of them here records the
            connection but &quot;Sync now&quot; will honestly report that it needs real partner
            credentials rather than pretending to call their API. Manual is the one channel that
            actually works today: it just records that a human synced availability out of band.
          </p>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{connections.length} channels registered</p>
        <ChannelConnectionFormDialog availableChannels={availableChannels} />
      </div>

      {connections.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No channels registered yet.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Channel</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last sync</TableHead>
              <TableHead>Note</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {connections.map((connection) => (
              <TableRow key={connection.id}>
                <TableCell className="font-medium">{CHANNEL_LABELS[connection.channel]}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[connection.status]}>{connection.status}</Badge>
                </TableCell>
                <TableCell>
                  {connection.lastSyncAt
                    ? new Date(connection.lastSyncAt).toLocaleString()
                    : 'Never'}
                </TableCell>
                <TableCell className="text-muted-foreground max-w-xs text-xs">
                  {connection.lastSyncNote ?? '—'}
                </TableCell>
                <TableCell>
                  <ChannelConnectionRowActions
                    connectionId={connection.id}
                    channelLabel={CHANNEL_LABELS[connection.channel]}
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
