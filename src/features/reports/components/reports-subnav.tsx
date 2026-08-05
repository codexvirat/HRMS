'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const links = [
  { href: '/reports', label: 'Overview' },
  { href: '/reports/hotel', label: 'Hotel' },
  { href: '/reports/restaurant', label: 'Restaurant' },
  { href: '/reports/inventory', label: 'Inventory' },
  { href: '/reports/financial', label: 'Financial' },
  { href: '/reports/tax', label: 'Tax' },
  { href: '/reports/employees', label: 'Employees' },
  { href: '/reports/customers', label: 'Customers' },
];

export function ReportsSubnav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto border-b px-6">
      {links.map((link) => {
        const isActive =
          link.href === '/reports' ? pathname === link.href : pathname.startsWith(link.href);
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
