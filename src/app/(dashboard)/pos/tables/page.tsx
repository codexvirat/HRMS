import Link from 'next/link';
import { LayoutGrid, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteTable } from '@/features/pos/actions/table.action';
import { TableFormDialog } from '@/features/pos/components/table-form-dialog';
import { getTables } from '@/features/pos/data/tables';

/**
 * Table SETUP only (names and seats). Orders for a table are taken on the
 * Billing screen's floor view — the one place dine-in orders live — so
 * this page links there instead of opening orders itself. Orders still
 * open from the older Orders screen are surfaced so they can be finished.
 */
export default async function TablesPage() {
  const organizationId = await requireActiveOrganizationId();
  const tables = await getTables(organizationId);
  const sorted = [...tables].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
  );
  const legacyOpen = sorted.filter((t) => t.orderTables[0]?.order.id);

  return (
    <div className="grid gap-5">
      <div className="bg-muted/40 flex flex-wrap items-center gap-4 rounded-xl border p-4">
        <LayoutGrid className="text-muted-foreground size-6" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Take table orders on Billing</p>
          <p className="text-muted-foreground text-sm">
            This page is only for setting up tables. Open a table, send KOTs, print the bill and
            settle it from the floor view on Billing. New tables appear there the next time Billing
            loads (or after &quot;Refresh menu&quot;).
          </p>
        </div>
        <Button nativeButton={false} render={<Link href="/pos/billing" />}>
          Open floor view
        </Button>
      </div>

      {legacyOpen.length > 0 && (
        <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
          <p className="font-semibold">Orders still open from the old Orders screen</p>
          <p className="text-muted-foreground mb-2">
            Finish these there (take payment) — new table orders go through Billing.
          </p>
          <div className="flex flex-wrap gap-2">
            {legacyOpen.map((t) => (
              <Button
                key={t.id}
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link href={`/pos/orders/${t.orderTables[0].order.id}`} />}
              >
                Finish order on {t.name}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {tables.length} table{tables.length === 1 ? '' : 's'}
        </p>
        <TableFormDialog />
      </div>

      {tables.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No tables yet. Add your tables (e.g. T1, T2…) to bill dine-in orders by table.
        </p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
          {sorted.map((table) => (
            <li
              key={table.id}
              className="bg-card flex items-center justify-between rounded-xl border p-3"
            >
              <div>
                <p className="text-lg font-bold">{table.name}</p>
                <p className="text-muted-foreground flex items-center gap-1 text-xs">
                  <Users className="size-3" /> {table.capacity} seats
                </p>
              </div>
              {!table.orderTables[0] && (
                <DeleteButton
                  action={deleteTable.bind(null, table.id)}
                  confirmMessage={`Delete table "${table.name}"?`}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
