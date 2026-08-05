'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const links = [
  { href: '/crm', label: 'Overview' },
  { href: '/crm/customers', label: 'Customers' },
  { href: '/crm/tiers', label: 'Membership Tiers' },
  { href: '/crm/coupons', label: 'Coupons' },
  { href: '/crm/campaigns', label: 'Campaigns' },
  { href: '/crm/notifications', label: 'Notification Log' },
];

export function CrmSubnav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto border-b px-6">
      {links.map((link) => {
        const isActive =
          link.href === '/crm' ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              'shrink-0 border-b-2 px-3 py-3 text-sm font-medium transition-colors',
              isActive
                ? 'border-primary text-foreground'
                : 'text-muted-foreground hover:text-foreground border-transparent',
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
