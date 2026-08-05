import type { LucideIcon } from 'lucide-react';
import {
  BedDouble,
  ChefHat,
  LineChart,
  Package,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';

export interface MarketingFeature {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const marketingFeatures: MarketingFeature[] = [
  {
    icon: BedDouble,
    title: 'Hotel PMS',
    description:
      'Reservations, check-in/out, housekeeping, and dynamic pricing for hotels, resorts, hostels, and villas.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Restaurant POS',
    description:
      'Table management, KOT/KDS, QR menus, split bills, and delivery — built for speed.',
  },
  {
    icon: Package,
    title: 'Inventory ERP',
    description:
      'Stock, purchase, recipes, wastage, and batch tracking across every property you run.',
  },
  {
    icon: Wallet,
    title: 'Finance & GST',
    description: 'Cash book, ledgers, tax reports, and GST-ready invoicing out of the box.',
  },
  {
    icon: ChefHat,
    title: 'Kitchen Operations',
    description: 'Chef screens and kitchen display systems that keep every order on time.',
  },
  {
    icon: LineChart,
    title: 'Analytics & AI',
    description:
      'Revenue prediction, demand forecasting, and business intelligence across your portfolio.',
  },
  {
    icon: ShieldCheck,
    title: 'Enterprise Security',
    description:
      'RBAC, 2FA, audit logs, and multi-tenant isolation designed for franchise-scale operations.',
  },
  {
    icon: Sparkles,
    title: 'Guest Experience',
    description:
      'Loyalty, feedback, and CRM tools that turn first-time guests into repeat customers.',
  },
];
