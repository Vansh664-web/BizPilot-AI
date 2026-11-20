import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Brand } from '@/components/brand';
import { SettingsLink, SidebarNav } from '@/components/layout/sidebar-nav';
import { APP } from '@/lib/app-config';
import { cn } from '@/lib/utils';

export function Sidebar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-card/70 backdrop-blur-xl transition-[width] duration-200 md:flex',
        collapsed ? 'w-[76px]' : 'w-[256px]',
      )}
    >
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border/70',
          collapsed ? 'justify-center px-2' : 'px-3',
        )}
      >
        <Brand compact={collapsed} />
      </div>

      <SidebarNav collapsed={collapsed} />

      <div className={cn('shrink-0 border-t border-border/70 p-3', collapsed && 'px-2')}>
        <SettingsLink collapsed={collapsed} />
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : undefined}
          className={cn(
            'mt-1 flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25',
            collapsed && 'md:justify-center md:px-0',
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-[18px] shrink-0" />
          ) : (
            <>
              <PanelLeftClose className="size-[18px] shrink-0" />
              <span>Collapse</span>
              <span className="ml-auto rounded border border-border bg-muted/50 px-1 py-0.5 text-[9px] font-medium tracking-wide text-muted-foreground">
                {APP.phase.split('·')[0].trim()}
              </span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
