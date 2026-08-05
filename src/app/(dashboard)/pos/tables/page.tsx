import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteTable } from '@/features/pos/actions/table.action';
import { TableFormDialog } from '@/features/pos/components/table-form-dialog';
import { TableStatusBadge } from '@/features/pos/components/table-status-badge';
import { getTables } from '@/features/pos/data/tables';

export default async function TablesPage() {
  const organizationId = await requireActiveOrganizationId();
  const tables = await getTables(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{tables.length} tables</p>
        <TableFormDialog />
      </div>

      {tables.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No tables yet.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tables.map((table) => {
            const openOrderId = table.orderTables[0]?.order.id;
            return (
              <Card key={table.id}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle>{table.name}</CardTitle>
                  <TableStatusBadge status={table.status} />
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                  <p className="text-muted-foreground text-sm">Seats {table.capacity}</p>
                  {openOrderId ? (
                    <Link
                      href={`/pos/orders/${openOrderId}`}
                      className="text-sm font-medium hover:underline"
                    >
                      View order
                    </Link>
                  ) : (
                    <DeleteButton
                      action={deleteTable.bind(null, table.id)}
                      confirmMessage={`Delete table "${table.name}"?`}
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
