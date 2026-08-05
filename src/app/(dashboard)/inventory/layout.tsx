import { InventorySubnav } from '@/features/inventory/components/inventory-subnav';

export default function InventoryLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Inventory ERP</h1>
      </div>
      <InventorySubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
