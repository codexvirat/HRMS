import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { NewOrderForm } from '@/features/pos/components/new-order-form';
import { getTableOptions } from '@/features/pos/data/tables';

export default async function NewOrderPage() {
  const organizationId = await requireActiveOrganizationId();
  const tables = await getTableOptions(organizationId);

  return (
    <div className="grid gap-6">
      <h2 className="text-xl font-semibold">New order</h2>
      <NewOrderForm tables={tables} />
    </div>
  );
}
