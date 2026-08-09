import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteProperty } from '@/features/pms/actions/property.action';
import { DeleteButton } from '@/components/shared/delete-button';
import { PropertyFormDialog } from '@/features/pms/components/property-form-dialog';
import { getProperties } from '@/features/pms/data/properties';

const TYPE_LABELS: Record<string, string> = {
  HOTEL: 'Hotel',
  RESTAURANT: 'Restaurant',
  BOTH: 'Hotel & Restaurant',
};

export default async function PropertiesPage() {
  const organizationId = await requireActiveOrganizationId();
  const properties = await getProperties(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {properties.length} properties — group rooms under each physical location and filter the
          Rooms list by property.
        </p>
        <PropertyFormDialog />
      </div>

      {properties.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No properties yet. If you run a single location, you can skip this — Rooms work fine
          without one. Add properties here once you operate more than one.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Rooms</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {properties.map((property) => (
              <TableRow key={property.id}>
                <TableCell className="font-medium">{property.name}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{TYPE_LABELS[property.type]}</Badge>
                </TableCell>
                <TableCell>{property.address ?? '—'}</TableCell>
                <TableCell>{property._count.rooms}</TableCell>
                <TableCell className="text-right">
                  <DeleteButton
                    action={deleteProperty.bind(null, property.id)}
                    confirmMessage={`Delete property "${property.name}"?`}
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
