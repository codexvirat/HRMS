import { PmsSubnav } from '@/features/pms/components/pms-subnav';

export default function PmsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Hotel PMS</h1>
      </div>
      <PmsSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
