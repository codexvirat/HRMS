import { OfflineOrderSync } from '@/features/pos/components/offline-order-sync';
import { PosSubnav } from '@/features/pos/components/pos-subnav';

export default function PosLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <PosSubnav />
      <OfflineOrderSync />
      <div className="p-4 lg:p-5">{children}</div>
    </div>
  );
}
