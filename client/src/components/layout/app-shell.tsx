import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/brand';
import { Header } from '@/components/layout/header';
import { Sidebar } from '@/components/layout/sidebar';
import { SettingsLink, SidebarNav } from '@/components/layout/sidebar-nav';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { APP } from '@/lib/app-config';
import { cn } from '@/lib/utils';

const COLLAPSE_KEY = 'bizpilot:sidebar-collapsed';

export function AppShell() {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, String(collapsed));
    } catch {
      // Storage can be blocked in private mode; the layout still works.
    }
  }, [collapsed]);

  return (
    <div className="min-h-dvh bg-background">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[290px] gap-0 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-16 shrink-0 items-center border-b border-border/70 px-4">
            <Brand />
          </div>
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
          <div className="shrink-0 border-t border-border/70 p-3">
            <SettingsLink onNavigate={() => setMobileOpen(false)} />
            <p className="mt-2 px-2.5 text-[10.5px] text-muted-foreground">{APP.phase}</p>
          </div>
        </SheetContent>
      </Sheet>

      <div
        className={cn(
          'flex min-h-dvh flex-col transition-[padding] duration-200 md:pl-[256px]',
          collapsed && 'md:pl-[76px]',
        )}
      >
        <Header onOpenNav={() => setMobileOpen(true)} />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
        </main>

        <footer className="border-t border-border/60 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-1 text-[10.5px] text-muted-foreground sm:flex-row">
            <span>
              {APP.name} v{APP.version} · {APP.phase}
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3" />
              Server-side AI · RLS on every table
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
