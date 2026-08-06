import Link from 'next/link';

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
import { getIotEventLogs } from '@/features/integrations/data/iot-event-logs';

export default async function IntegrationsIotPage() {
  const organizationId = await requireActiveOrganizationId();
  const events = await getIotEventLogs(organizationId);

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>How to send events</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <p className="text-muted-foreground text-sm">
            Any vendor&apos;s gateway device (biometric reader, door lock, or similar) can POST
            events to this endpoint, authenticated with an API key issued under{' '}
            <Link href="/admin/api-keys" className="text-primary hover:underline">
              Admin &gt; API Keys
            </Link>{' '}
            — the same key mechanism every other /api/v1 route uses. No vendor-specific SDK is built
            here; <code>source</code> and <code>eventType</code> are free text and{' '}
            <code>payload</code> is opaque JSON.
          </p>
          <pre className="bg-muted overflow-x-auto rounded-md border p-3 text-xs">
            {`curl -X POST ${process.env.NEXT_PUBLIC_APP_URL ?? 'https://your-app-url'}/api/v1/iot/events \\
  -H "Authorization: Bearer hrms_live_xxxxxxxxxxxxxxxxxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"source":"biometric-reader-1","eventType":"check_in","payload":{"employeeId":"emp_123"}}'`}
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent events</CardTitle>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-muted-foreground text-sm">No events received yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Received</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Event type</TableHead>
                  <TableHead>Payload</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className="whitespace-nowrap">
                      {new Date(event.receivedAt).toLocaleString()}
                    </TableCell>
                    <TableCell>{event.source}</TableCell>
                    <TableCell>{event.eventType}</TableCell>
                    <TableCell className="max-w-sm truncate font-mono text-xs">
                      {JSON.stringify(event.payload)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
