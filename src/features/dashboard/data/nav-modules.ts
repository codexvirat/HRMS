import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  BedDouble,
  Briefcase,
  LayoutDashboard,
  Package,
  Plug,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  Users,
  Wallet,
} from 'lucide-react';

export interface NavModule {
  label: string;
  href: string;
  icon: LucideIcon;
  soon?: boolean;
}

export const navModules: NavModule[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Hotel PMS', href: '/pms', icon: BedDouble },
  { label: 'Restaurant POS', href: '/pos', icon: UtensilsCrossed },
  { label: 'Inventory ERP', href: '/inventory', icon: Package },
  { label: 'Finance', href: '/finance', icon: Wallet },
  { label: 'Payroll', href: '/payroll', icon: Briefcase },
  { label: 'CRM', href: '/crm', icon: Users },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'Admin', href: '/admin', icon: ShieldCheck },
  { label: 'Integrations', href: '/integrations', icon: Plug },
  { label: 'AI', href: '/ai', icon: Sparkles },
];
