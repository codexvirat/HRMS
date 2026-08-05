import { ReportsSubnav } from '@/features/reports/components/reports-subnav';

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">Reports & Analytics</h1>
      </div>
      <ReportsSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
