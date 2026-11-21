import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, MoreHorizontal, ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/brand';
import { BusinessSwitcher } from '@/components/layout/business-switcher';
import { CommandMenu } from '@/components/layout/command-menu';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { UserMenu } from '@/components/layout/user-menu';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { toast } from '@/components/ui/sonner';
import { MORE_NAV, PILL_NAV, SETTINGS_ITEM } from '@/lib/navigation';
import { cn } from '@/lib/utils';

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
          {/* Left: brand */}
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="size-9 rounded-full lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </Button>
            <Brand />
          </div>

          {/* Center: floating pill navigation */}
          <nav className="hidden flex-1 justify-center lg:flex" aria-label="Primary">
            <div className="pill-nav">
              {PILL_NAV.map((item) => (
                <NavLink
                  key={item.href}
                  to={item.href}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                    )
                  }
                >
                  <item.icon className="size-3.5" />
                  {item.label}
                </NavLink>
              ))}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
                    aria-label="More navigation"
                  >
                    <MoreHorizontal className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel>More</DropdownMenuLabel>
                  {[...MORE_NAV, SETTINGS_ITEM].map((item) => (
                    <DropdownMenuItem key={item.href} onSelect={() => navigate(item.href)}>
                      <item.icon className="size-4" />
                      {item.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </nav>

          {/* Right: search, alerts, theme, profile */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-[12px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground md:flex"
            >
              <span>Search anything</span>
              <kbd className="rounded border border-border bg-muted/60 px-1.5 py-0.5 font-sans text-[10px]">⌘K</kbd>
            </button>
            <Button variant="ghost" size="icon" className="size-9 rounded-full md:hidden" onClick={() => setSearchOpen(true)} aria-label="Search">
              <span className="sr-only">Search</span>
              <svg viewBox="0 0 24 24" className="size-[17px]" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-9 rounded-full"
              aria-label="Notifications"
              onClick={() => toast.info('3 items need attention', { description: 'Overdue invoices and low-stock products.' })}
            >
              <Bell className="size-[17px]" />
              <span className="absolute right-1.5 top-1.5 grid size-3.5 place-items-center rounded-full bg-destructive text-[8px] font-bold text-destructive-foreground">3</span>
            </Button>
            <ThemeToggle />
            <div className="hidden sm:block"><BusinessSwitcher /></div>
            <UserMenu />
          </div>
        </div>
      </header>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[290px] gap-0 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-16 shrink-0 items-center border-b border-border px-4">
            <Brand />
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Mobile navigation">
            {[...PILL_NAV, ...MORE_NAV, SETTINGS_ITEM].map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors',
                    isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )
                }
              >
                <item.icon className="size-4" />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-border p-3 sm:hidden"><BusinessSwitcher /></div>
        </SheetContent>
      </Sheet>

      <main className="mx-auto w-full max-w-[1600px] px-4 py-6 pb-28 sm:px-6 sm:pb-8 lg:px-8">
        <Outlet />
      </main>

      <footer className="mx-auto flex max-w-[1600px] flex-col gap-2 px-4 pb-24 text-[10.5px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pb-6 lg:px-8">
        <span className="flex items-center gap-1.5"><ShieldCheck className="size-3 shrink-0" /> Server-side AI · RLS on every table</span>
        <span>BizPilot AI · Your Business. Your Data.</span>
      </footer>

      <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
