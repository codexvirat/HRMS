'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const links = [
  { href: '/pos/billing', label: 'Billing' },
  { href: '/pos/orders', label: 'Orders' },
  { href: '/pos/kitchen', label: 'Kitchen' },
  { href: '/pos/tables', label: 'Tables' },
  { href: '/pos/menu', label: 'Menu' },
  { href: '/pos/day-end', label: 'Day-end' },
];

export function PosSubnav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto border-b px-6">
      {links.map((link) => {
        const isActive = pathname.startsWith(link.href);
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
