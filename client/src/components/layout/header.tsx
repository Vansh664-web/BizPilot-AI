import { Bell, ChevronRight, Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { BusinessSwitcher } from '@/components/layout/business-switcher';
import { NewTransactionMenu } from '@/components/layout/new-transaction-menu';
import { UserMenu } from '@/components/layout/user-menu';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { APP } from '@/lib/app-config';
import { findNavGroup, findNavItem } from '@/lib/navigation';

export function Header({ onOpenNav }: { onOpenNav: () => void }) {
  const { pathname } = useLocation();
  const item = findNavItem(pathname);
  const group = findNavGroup(pathname);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 border-b border-border/70 bg-background/80 px-3 backdrop-blur-xl sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="size-9 md:hidden"
        onClick={onOpenNav}
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </Button>

      <div className="hidden min-w-0 items-center gap-2 md:flex">
        <span className="text-xs font-medium text-muted-foreground">{group ?? APP.name}</span>
        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/40" />
        <span className="truncate text-sm font-semibold">{item?.label ?? 'Dashboard'}</span>
      </div>

      <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
        <BusinessSwitcher />
        <NewTransactionMenu />
        <Button
          variant="ghost"
          size="icon"
          className="hidden size-9 sm:inline-flex"
          aria-label="Notifications"
          onClick={() =>
            toast.info('No notifications yet', {
              description: 'Stock alerts and overdue reminders will appear here.',
            })
          }
        >
          <Bell className="size-[18px]" />
        </Button>
        <UserMenu />
      </div>
    </header>
  );
}
