import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { revokeApiKey } from '@/features/admin/actions/api-key.action';
import { ApiKeyCreateDialog } from '@/features/admin/components/api-key-create-dialog';
import { getApiKeys } from '@/features/admin/data/api-keys';

export default async function ApiKeysPage() {
  const organizationId = await requireActiveOrganizationId();
  const apiKeys = await getApiKeys(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {apiKeys.length} API keys ·{' '}
          <a href="/docs/api" target="_blank" rel="noreferrer" className="hover:underline">
            API reference
          </a>
        </p>
        <ApiKeyCreateDialog />
      </div>

      {apiKeys.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No API keys yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Key</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last used</TableHead>
              <TableHead>Created</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {apiKeys.map((key) => (
              <TableRow key={key.id}>
                <TableCell className="font-medium">{key.name}</TableCell>
                <TableCell className="font-mono text-xs">{key.keyPrefix}…</TableCell>
                <TableCell>
                  {key.revokedAt ? (
                    <Badge variant="destructive">Revoked</Badge>
                  ) : (
                    <Badge variant="secondary">Active</Badge>
                  )}
                </TableCell>
                <TableCell>
                  {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'Never'}
                </TableCell>
                <TableCell>{new Date(key.createdAt).toLocaleDateString()}</TableCell>
                <TableCell>
                  {!key.revokedAt && (
                    <DeleteButton
                      action={revokeApiKey.bind(null, key.id)}
                      confirmMessage={`Revoke the API key "${key.name}"? Anything using it will stop working immediately.`}
                      label="Revoke"
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
