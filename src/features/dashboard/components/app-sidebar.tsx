'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { siteConfig } from '@/config/site';

import { navModules } from '../data/nav-modules';

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link href="/dashboard" className="flex items-center gap-2 px-2 py-1.5">
          <span className="text-lg font-semibold tracking-tight">{siteConfig.name}</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Modules</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navModules.map((module) => (
                <SidebarMenuItem key={module.href}>
                  <SidebarMenuButton
                    isActive={
                      module.href === '/dashboard'
                        ? pathname === module.href
                        : pathname.startsWith(module.href)
                    }
                    disabled={module.soon}
                    tooltip={module.label}
                    render={
                      module.soon ? (
                        <span aria-disabled="true" className="cursor-not-allowed opacity-50" />
                      ) : (
                        <Link href={module.href} />
                      )
                    }
                  >
                    <module.icon />
                    <span>{module.label}</span>
                    {module.soon && (
                      <Badge variant="secondary" className="ml-auto">
                        Soon
                      </Badge>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
