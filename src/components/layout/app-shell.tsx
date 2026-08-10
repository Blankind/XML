
'use client';

import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/sidebar';
import { AppHeader } from '@/components/layout/header';
import { usePathname } from 'next/navigation';

const getTitleForPath = (path: string): string => {
  if (path === '/faktur-pajak') return 'Generator Faktur Pajak';
  if (path === '/settings') return 'Settings';
  if (path === '/') return 'ERPConnect';
  return 'ERPConnect';
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const title = getTitleForPath(pathname);

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <AppHeader title={title} />
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
