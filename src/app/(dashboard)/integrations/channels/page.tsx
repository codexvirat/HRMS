import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { canManageOrgSettings } from '@/features/admin/data/permissions';
import { AiosellActivityLog } from '@/features/integrations/components/aiosell-activity-log';
import { AiosellRoomMappingForm } from '@/features/integrations/components/aiosell-room-mapping-form';
import { AiosellSetupDialog } from '@/features/integrations/components/aiosell-setup-dialog';
import { AiosellSyncButtons } from '@/features/integrations/components/aiosell-sync-buttons';
import { ChannelConnectionFormDialog } from '@/features/integrations/components/channel-connection-form-dialog';
import { ChannelConnectionRowActions } from '@/features/integrations/components/channel-connection-row-actions';
import { CHANNEL_LABELS } from '@/features/integrations/data/channel-labels';
import { getAiosellActivity, getAiosellSetup } from '@/features/integrations/data/aiosell';
import { getChannelConnections } from '@/features/integrations/data/channel-connections';

const STATUS_VARIANT = {
  NOT_CONNECTED: 'outline',
  CONNECTED: 'secondary',
  ERROR: 'destructive',
} as const;

const ALL_CHANNELS = Object.keys(CHANNEL_LABELS) as (keyof typeof CHANNEL_LABELS)[];

export default async function IntegrationsChannelsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [connections, aiosell, canManage] = await Promise.all([
    getChannelConnections(organizationId),
    getAiosellSetup(organizationId),
    canManageOrgSettings(organizationId),
  ]);
  const activity = aiosell && canManage ? await getAiosellActivity(organizationId) : [];
  const unmappedCount = aiosell?.roomTypes.filter((rt) => !rt.cmRoomCode).length ?? 0;

  const registeredChannels = new Set(connections.map((c) => c.channel));
  const availableChannels = ALL_CHANNELS.filter((channel) => !registeredChannels.has(channel));

  return (
    <div className="grid gap-6">
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground text-sm">
            To sell rooms on MakeMyTrip, Goibibo, Booking.com, Agoda and other OTAs, add{' '}
            <strong>Aiosell (Channel Manager)</strong>: OTA bookings then arrive in Reservations
            automatically, and every booking, cancellation and rate change here is pushed to all
            OTAs through Aiosell. Connecting an OTA <em>directly</em> requires a partner API
            application with that company, so &quot;Sync now&quot; on those honestly reports that it
            needs partner credentials rather than pretending to call their API. Manual just records
            that a human synced availability out of band.
          </p>
        </CardContent>
      </Card>

      {aiosell && canManage && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              Aiosell channel manager
              <Badge variant={STATUS_VARIANT[aiosell.status as keyof typeof STATUS_VARIANT]}>
                {aiosell.status}
              </Badge>
              {unmappedCount > 0 && (
                <Badge variant="destructive">
                  {unmappedCount} unmapped room type{unmappedCount === 1 ? '' : 's'}
                </Badge>
              )}
            </CardTitle>
            <AiosellSetupDialog
              hotelCode={aiosell.hotelCode}
              partnerSlug={aiosell.partnerSlug}
              baseUrl={aiosell.baseUrl}
              username={aiosell.username}
              hasPassword={aiosell.hasPassword}
              verifyWebhookAuth={aiosell.verifyWebhookAuth}
              maskedWebhookUrl={aiosell.maskedWebhookUrl}
            />
          </CardHeader>
          <CardContent className="grid gap-6">
            <div className="text-muted-foreground grid gap-1 text-sm">
              <p>
                Hotel code: <span className="text-foreground">{aiosell.hotelCode || '—'}</span>
                {' · '}Partner slug:{' '}
                <span className="text-foreground">{aiosell.partnerSlug || '—'}</span>
              </p>
              <p className="font-mono text-xs break-all">
                Webhook: {aiosell.maskedWebhookUrl ?? 'not generated yet'}
              </p>
            </div>
            <AiosellSyncButtons connected={aiosell.status === 'CONNECTED'} />
            <div className="grid gap-2">
              <h3 className="text-sm font-medium">Room mapping</h3>
              <p className="text-muted-foreground text-xs">
                Use the exact room and rate plan codes configured in Aiosell (Test connection lists
                them). Unmapped room types are not sold on OTAs, and OTA bookings for an unknown
                room code are not imported.
              </p>
              <AiosellRoomMappingForm roomTypes={aiosell.roomTypes} />
            </div>
            <div className="grid gap-2">
              <h3 className="text-sm font-medium">Sync log (last 50)</h3>
              <AiosellActivityLog rows={activity} />
            </div>
          </CardContent>
        </Card>
      )}
      {aiosell && !canManage && (
        <p className="text-muted-foreground text-sm">
          Aiosell is {aiosell.status === 'CONNECTED' ? 'connected' : 'not connected yet'}. Only
          owners and admins can change its settings.
        </p>
      )}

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
