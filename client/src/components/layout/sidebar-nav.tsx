import { NavLink } from 'react-router-dom';
import { Settings } from 'lucide-react';
import { NAV_GROUPS, SETTINGS_ITEM } from '@/lib/navigation';
import { cn } from '@/lib/utils';

interface SidebarNavProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function SidebarNav({ collapsed = false, onNavigate }: SidebarNavProps) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
      <div className="space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p
              className={cn(
                'px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/75',
                collapsed && 'md:sr-only',
              )}
            >
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.href}>
                  <NavLink
                    to={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium text-muted-foreground transition-colors',
                        'hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25',
                        isActive && 'bg-primary/10 text-primary-2 hover:bg-primary/10 hover:text-primary-2',
                        collapsed && 'md:justify-center md:px-0',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className="size-[18px] shrink-0"
                          strokeWidth={isActive ? 2.25 : 2}
                        />
                        <span className={cn('truncate', collapsed && 'md:hidden')}>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

export function SettingsLink({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={SETTINGS_ITEM.href}
      onClick={onNavigate}
      title={collapsed ? SETTINGS_ITEM.label : undefined}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium text-muted-foreground transition-colors',
          'hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25',
          isActive && 'bg-primary/10 text-primary-2',
          collapsed && 'md:justify-center md:px-0',
        )
      }
    >
      <Settings className="size-[18px] shrink-0" />
      <span className={cn('truncate', collapsed && 'md:hidden')}>{SETTINGS_ITEM.label}</span>
    </NavLink>
  );
}
