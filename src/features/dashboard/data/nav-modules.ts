import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  BedDouble,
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
  { label: 'Hotel PMS', href: '/pms', icon: BedDouble, soon: true },
  { label: 'Restaurant POS', href: '/pos', icon: UtensilsCrossed, soon: true },
  { label: 'Inventory ERP', href: '/inventory', icon: Package, soon: true },
  { label: 'Finance', href: '/finance', icon: Wallet, soon: true },
  { label: 'CRM', href: '/crm', icon: Users, soon: true },
  { label: 'Reports', href: '/reports', icon: BarChart3, soon: true },
  { label: 'Admin', href: '/admin', icon: ShieldCheck, soon: true },
  { label: 'Integrations', href: '/integrations', icon: Plug, soon: true },
  { label: 'AI', href: '/ai', icon: Sparkles, soon: true },
];
