'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const links = [
  { href: '/inventory', label: 'Overview' },
  { href: '/inventory/items', label: 'Items' },
  { href: '/inventory/categories', label: 'Categories' },
  { href: '/inventory/warehouses', label: 'Warehouses' },
  { href: '/inventory/suppliers', label: 'Suppliers' },
  { href: '/inventory/purchase-orders', label: 'Purchase Orders' },
  { href: '/inventory/transfers', label: 'Transfers' },
  { href: '/inventory/adjustments', label: 'Adjustments' },
  { href: '/inventory/recipes', label: 'Recipes' },
  { href: '/inventory/valuation', label: 'Valuation' },
];

export function InventorySubnav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto border-b px-6">
      {links.map((link) => {
        const isActive =
          link.href === '/inventory' ? pathname === link.href : pathname.startsWith(link.href);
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
