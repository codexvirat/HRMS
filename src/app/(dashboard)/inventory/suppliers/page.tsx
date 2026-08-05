import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteSupplier } from '@/features/inventory/actions/supplier.action';
import { SupplierFormDialog } from '@/features/inventory/components/supplier-form-dialog';
import { getSuppliers } from '@/features/inventory/data/suppliers';

export default async function SuppliersPage() {
  const organizationId = await requireActiveOrganizationId();
  const suppliers = await getSuppliers(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{suppliers.length} suppliers</p>
        <SupplierFormDialog />
      </div>

      {suppliers.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No suppliers yet.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((supplier) => (
            <Card key={supplier.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle>{supplier.name}</CardTitle>
                <DeleteButton
                  action={deleteSupplier.bind(null, supplier.id)}
                  confirmMessage={`Delete supplier "${supplier.name}"?`}
                />
              </CardHeader>
              <CardContent className="grid gap-1 text-sm">
                {supplier.contactName && <p>{supplier.contactName}</p>}
                {supplier.phone && <p className="text-muted-foreground">{supplier.phone}</p>}
                {supplier.email && <p className="text-muted-foreground">{supplier.email}</p>}
                {supplier.gstNumber && (
                  <p className="text-muted-foreground">GST: {supplier.gstNumber}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
