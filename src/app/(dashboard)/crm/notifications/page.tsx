import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getNotificationLogs } from '@/features/crm/data/notifications';
import type { CampaignChannel, NotificationStatus } from '@/generated/prisma/enums';

export default async function NotificationLogPage({
  searchParams,
}: {
  searchParams: Promise<{ channel?: string; status?: string }>;
}) {
  const { channel, status } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const logs = await getNotificationLogs(organizationId, {
    channel: channel && channel !== 'ANY' ? (channel as CampaignChannel) : undefined,
    status: status && status !== 'ANY' ? (status as NotificationStatus) : undefined,
  });

  return (
    <div className="grid gap-4">
      <form className="flex flex-wrap items-end gap-3" method="get">
        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor="log-channel">
            Channel
          </label>
          <Select name="channel" defaultValue={channel || 'ANY'}>
            <SelectTrigger id="log-channel" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ANY">Any channel</SelectItem>
              <SelectItem value="SMS">SMS</SelectItem>
              <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
              <SelectItem value="EMAIL">Email</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor="log-status">
            Status
          </label>
          <Select name="status" defaultValue={status || 'ANY'}>
            <SelectTrigger id="log-status" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ANY">Any status</SelectItem>
              <SelectItem value="QUEUED">Queued</SelectItem>
              <SelectItem value="SENT">Sent</SelectItem>
              <SelectItem value="FAILED">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" variant="outline">
          Apply
        </Button>
      </form>

      {logs.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No notifications logged yet.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Recipient</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Campaign</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent at</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="font-medium">{log.recipient}</TableCell>
                <TableCell>{log.channel}</TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {log.campaign?.name || '—'}
                </TableCell>
                <TableCell>
                  <Badge variant={log.status === 'SENT' ? 'default' : 'destructive'}>
                    {log.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {new Date(log.createdAt).toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
