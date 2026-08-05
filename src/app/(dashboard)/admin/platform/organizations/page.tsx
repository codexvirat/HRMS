import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { OrgStatusButton } from '@/features/platform-admin/components/org-status-button';
import { getAllOrganizations } from '@/features/platform-admin/data/organizations';

function statusVariant(status: string): 'secondary' | 'destructive' | 'outline' {
  if (status === 'SUSPENDED' || status === 'CANCELLED') return 'destructive';
  if (status === 'TRIAL') return 'outline';
  return 'secondary';
}

export default async function PlatformOrganizationsPage() {
  const organizations = await getAllOrganizations();

  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-sm">{organizations.length} organizations</p>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Slug</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Plan</TableHead>
            <TableHead>Members</TableHead>
            <TableHead>Created</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {organizations.map((org) => (
            <TableRow key={org.id}>
              <TableCell className="font-medium">{org.name}</TableCell>
              <TableCell className="text-muted-foreground">{org.slug}</TableCell>
              <TableCell>
                <Badge variant={statusVariant(org.status)}>{org.status}</Badge>
              </TableCell>
              <TableCell>{org.planName ?? '—'}</TableCell>
              <TableCell>{org.memberCount}</TableCell>
              <TableCell>{new Date(org.createdAt).toLocaleDateString()}</TableCell>
              <TableCell>
                <OrgStatusButton
                  organizationId={org.id}
                  organizationName={org.name}
                  status={org.status}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
