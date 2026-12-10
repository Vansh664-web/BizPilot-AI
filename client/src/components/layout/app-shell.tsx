import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CalendarDays,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
} from 'lucide-react';
import { Brand } from '@/components/brand';
import { AccentSwitcher } from '@/components/layout/accent-switcher';
import { BusinessSwitcher } from '@/components/layout/business-switcher';
import { CommandMenu } from '@/components/layout/command-menu';
import { NotificationBell } from '@/components/layout/notification-bell';
import { SoundToggle } from '@/components/layout/sound-toggle';
import { UserMenu } from '@/components/layout/user-menu';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/hooks/use-auth';
import { useSound } from '@/hooks/use-sound';
import { SECONDARY_NAV, SIDEBAR_NAV, findNavGroup, findNavItem } from '@/lib/navigation';
import { cn } from '@/lib/utils';

const COLLAPSE_KEY = 'bizpilot:sidebar-collapsed';

function readCollapsed() {
  try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const { pathname } = useLocation();
  useNavigate(); // keep router context available for future actions
  const { session, signOut } = useAuth();
  const { play } = useSound();
  const reduceMotion = useReducedMotion();

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  useEffect(() => {
    try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ }
  }, [collapsed]);

  // Play nav sound on route change (skip initial mount)
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!mounted) { setMounted(true); return; }
    play('nav');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Global soft click sound for primary buttons
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button, a, [role="button"]');
      if (btn) play('click');
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, [play]);

  const navItem = findNavItem(pathname);
  const pageTitle = navItem?.label ?? 'BizPilot AI';
  const navGroup = findNavGroup(pathname) ?? 'Workspace';
  const email = session?.user.email ?? 'User';
  const initials = (email.split('@')[0] || 'U').slice(0, 2).toUpperCase();

  const mainPad = collapsed ? 'md:pl-[72px]' : 'md:pl-[260px]';

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to content
      </a>

      {/* Sidebar - desktop */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-sidebar-border bg-[var(--sidebar-bg)] transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:flex',
          collapsed ? 'w-[72px]' : 'w-[260px]',
        )}
      >
        <div className={cn('flex h-16 shrink-0 items-center border-b border-sidebar-border', collapsed ? 'justify-center px-2' : 'px-4')}>
          <Brand compact={collapsed} linkTo="/app/dashboard" />
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-4" aria-label="Primary navigation">
          <div className={cn('mb-2 px-3', collapsed && 'px-0 text-center')}>
            {!collapsed ? (
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">Workspace</p>
            ) : (
              <div className="mx-auto h-px w-8 bg-border" />
            )}
          </div>
          <div className="space-y-1">
            {SIDEBAR_NAV.filter((i) => i.href !== '/app/settings').map((item) => (
              <SidebarLink key={item.href} item={item} collapsed={collapsed} indicatorGroup="desktop" />
            ))}
          </div>

          <div className={cn('mt-6 mb-2 px-3', collapsed && 'px-0 text-center')}>
            {!collapsed ? (
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">More</p>
            ) : (
              <div className="mx-auto h-px w-8 bg-border" />
            )}
          </div>
          <div className="space-y-1">
            {SECONDARY_NAV.map((item) => (
              <SidebarLink key={item.href} item={item} collapsed={collapsed} indicatorGroup="desktop" />
            ))}
          </div>
        </nav>

        <div className="shrink-0 border-t border-sidebar-border p-2">
          <SidebarLink item={SIDEBAR_NAV.find((i) => i.href === '/app/settings')!} collapsed={collapsed} indicatorGroup="desktop" />
          <button
            type="button"
            onClick={() => { setCollapsed((v) => !v); play('click'); }}
            className={cn(
              'mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-muted-foreground transition-all hover:bg-[var(--sidebar-hover)] hover:text-foreground',
              collapsed && 'justify-center px-0',
            )}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <><PanelLeftClose className="size-[18px]" /><span>Collapse</span></>}
          </button>

          <div className={cn('mt-2 rounded-xl border border-border/60 bg-muted/20', collapsed ? 'p-2' : 'p-3')}>
            <div className={cn('flex items-center gap-3', collapsed && 'justify-center')}>
              <div className="grid size-9 shrink-0 place-items-center rounded-full gradient-primary text-[11px] font-bold text-white shadow-sm">
                {initials}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold">{email.split('@')[0]}</p>
                  <p className="truncate text-[10.5px] text-muted-foreground">{email}</p>
                </div>
              )}
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => { play('logout'); void signOut(); }}
                  className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="size-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[290px] gap-0 border-r border-sidebar-border bg-[var(--sidebar-bg)] p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-16 items-center border-b border-sidebar-border px-4">
            <Brand linkTo="/app/dashboard" />
          </div>
          <nav className="flex-1 overflow-y-auto px-2 py-4" aria-label="Mobile navigation">
            <div className="mb-2 px-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">Workspace</p>
            </div>
            <div className="space-y-1">
              {SIDEBAR_NAV.filter((i) => i.href !== '/app/settings').map((item) => (
                <SidebarLink key={item.href} item={item} collapsed={false} indicatorGroup="mobile" onNavigate={() => setMobileOpen(false)} />
              ))}
            </div>
            <div className="mt-6 mb-2 px-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">More</p>
            </div>
            <div className="space-y-1">
              {SECONDARY_NAV.map((item) => (
                <SidebarLink key={item.href} item={item} collapsed={false} indicatorGroup="mobile" onNavigate={() => setMobileOpen(false)} />
              ))}
            </div>
            <div className="mt-4 border-t border-sidebar-border pt-4">
              <SidebarLink item={SIDEBAR_NAV.find((i) => i.href === '/app/settings')!} collapsed={false} indicatorGroup="mobile" onNavigate={() => setMobileOpen(false)} />
            </div>
          </nav>
          <div className="border-t border-sidebar-border p-3">
            <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-full gradient-primary text-[11px] font-bold text-white">{initials}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold">{email.split('@')[0]}</p>
                <p className="truncate text-[10.5px] text-muted-foreground">{email}</p>
              </div>
              <button type="button" onClick={() => { play('logout'); void signOut(); }} className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label="Sign out">
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main area */}
      <div className={cn('min-h-dvh transition-[padding] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]', mainPad)}>
        {/* Top header */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/70 bg-background/70 px-4 backdrop-blur-xl sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-xl md:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="size-5" />
          </Button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="hidden sm:inline">BizPilot AI</span>
              <ChevronRight className="hidden size-3 sm:inline" />
              <span className="hidden text-muted-foreground/70 sm:inline">{navGroup}</span>
              <ChevronRight className="hidden size-3 sm:inline" />
              <span className="truncate font-medium text-foreground/80">{pageTitle}</span>
            </div>
            <motion.h2
              key={pageTitle}
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="truncate font-heading text-[15px] font-semibold leading-tight sm:text-base"
            >
              {pageTitle}
            </motion.h2>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden items-center gap-2 rounded-xl border border-border bg-card/60 px-3 py-2 text-[12px] text-muted-foreground transition-all hover:border-primary/40 hover:bg-card hover:text-foreground xl:flex"
          >
            <Search className="size-3.5" />
            <span>Search anything…</span>
            <kbd className="ml-2 rounded border border-border bg-muted/60 px-1.5 py-0.5 font-sans text-[10px]">⌘K</kbd>
          </button>

          <div className="hidden items-center gap-1.5 rounded-xl border border-border bg-card/50 px-2.5 py-1.5 text-[11.5px] text-muted-foreground xl:flex">
            <CalendarDays className="size-3.5" />
            <span>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <Button variant="ghost" size="icon" className="size-9 rounded-full xl:hidden" onClick={() => setSearchOpen(true)} aria-label="Search">
              <Search className="size-[17px]" />
            </Button>
            <NotificationBell className="size-9 rounded-full" iconClassName="size-[17px]" />
            <SoundToggle />
            <AccentSwitcher />
            <div className="hidden xl:block"><BusinessSwitcher /></div>
            <UserMenu />
          </div>
        </header>

        <main id="main-content" className="min-h-[calc(100dvh-4rem)] overflow-y-auto">
          <motion.div
            key={pathname}
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-[1600px] px-4 py-6 pb-28 sm:px-6 lg:px-8"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}

function SidebarLink({
  item,
  collapsed,
  onNavigate,
  indicatorGroup,
}: {
  item: { label: string; href: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; description: string };
  collapsed: boolean;
  onNavigate?: () => void;
  /** When set, the active rail slides between items instead of jumping. */
  indicatorGroup?: string;
}) {
  const Icon = item.icon;
  const reduceMotion = useReducedMotion();
  const indicatorClass =
    'absolute left-0 top-[20%] bottom-[20%] w-[3px] rounded-r-full bg-gradient-to-b from-primary to-[var(--primary-2)] shadow-nav-dot';
  return (
    <NavLink
      to={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-[var(--sidebar-active)] text-primary-2 shadow-active-nav'
            : 'text-muted-foreground hover:bg-[var(--sidebar-hover)] hover:text-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (indicatorGroup && !reduceMotion ? (
            <motion.span
              layoutId={`nav-active-${indicatorGroup}`}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              className={indicatorClass}
            />
          ) : (
            <span className={indicatorClass} />
          ))}
          <Icon
            className={cn('size-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5', isActive && 'text-primary-2')}
            strokeWidth={isActive ? 2.2 : 1.8}
          />
          <span className={cn('truncate', collapsed && 'sr-only')}>{item.label}</span>
          {collapsed && (
            <span className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 text-[11px] font-medium text-foreground shadow-lg group-hover:block group-focus-visible:block">
              {item.label}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}
