import { OfflineOrderSync } from '@/features/pos/components/offline-order-sync';
import { PosSubnav } from '@/features/pos/components/pos-subnav';

export default function PosLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Restaurant POS</h1>
      </div>
      <PosSubnav />
      <OfflineOrderSync />
      <div className="p-6">{children}</div>
    </div>
  );
}
