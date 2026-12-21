'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChefHat, LayoutGrid, List, Moon, Receipt, UtensilsCrossed } from 'lucide-react';

import { cn } from '@/lib/utils';

const links = [
  { href: '/pos/billing', label: 'Billing', icon: Receipt },
  { href: '/pos/bills', label: 'Bills', icon: List },
  { href: '/pos/kitchen', label: 'Kitchen', icon: ChefHat },
  { href: '/pos/menu', label: 'Menu', icon: UtensilsCrossed },
  { href: '/pos/tables', label: 'Table setup', icon: LayoutGrid },
  { href: '/pos/day-end', label: 'Day-end', icon: Moon },
];

export function PosSubnav() {
  const pathname = usePathname();

  return (
    <nav className="bg-background/95 sticky top-0 z-10 flex items-center gap-1 overflow-x-auto border-b px-4 backdrop-blur lg:px-5">
      <span className="mr-3 hidden shrink-0 text-sm font-bold tracking-tight sm:block">
        Restaurant POS
      </span>
      {links.map((link) => {
        const isActive =
          pathname.startsWith(link.href) ||
          (link.href === '/pos/bills' && pathname.startsWith('/pos/orders'));
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              'flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-medium transition-colors',
              isActive
                ? 'border-primary text-foreground'
                : 'text-muted-foreground hover:text-foreground border-transparent',
            )}
          >
            <link.icon className="size-4" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
