import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { AuditLogFilters } from '@/features/admin/components/audit-log-filters';
import { getAuditLogFilterOptions, getAuditLogs } from '@/features/admin/data/audit-logs';

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; entityType?: string; from?: string; to?: string }>;
}) {
  const organizationId = await requireActiveOrganizationId();
  const params = await searchParams;

  const filter = {
    action: params.action && params.action !== 'all' ? params.action : undefined,
    entityType: params.entityType && params.entityType !== 'all' ? params.entityType : undefined,
    from: params.from,
    to: params.to,
  };

  const [logs, options] = await Promise.all([
    getAuditLogs(organizationId, filter),
    getAuditLogFilterOptions(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <AuditLogFilters
        actions={options.actions}
        entityTypes={options.entityTypes}
        action={params.action}
        entityType={params.entityType}
        from={params.from}
        to={params.to}
      />

      <p className="text-muted-foreground text-sm">
        {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
        {logs.length === 200 ? ' (showing the most recent 200)' : ''}
      </p>

      {logs.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No audit log entries match these filters.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>User</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString()}
                </TableCell>
                <TableCell className="font-mono text-xs">{log.action}</TableCell>
                <TableCell>
                  {log.entityType}
                  {log.entityId && (
                    <span className="text-muted-foreground"> #{log.entityId.slice(-8)}</span>
                  )}
                </TableCell>
                <TableCell>{log.userName ?? log.userEmail ?? 'System'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
