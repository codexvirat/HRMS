import { CrmSubnav } from '@/features/crm/components/crm-subnav';

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="px-6 py-4">
        <h1 className="text-2xl font-semibold tracking-tight">CRM</h1>
      </div>
      <CrmSubnav />
      <div className="p-6">{children}</div>
    </div>
  );
}
