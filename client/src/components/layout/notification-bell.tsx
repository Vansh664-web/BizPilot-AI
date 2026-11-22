import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useNotifications, type NotificationItem } from '@/hooks/use-notifications';

interface NotificationBellProps {
  className?: string;
  iconClassName?: string;
  showBadge?: boolean;
}

/** Bell with a real, tenant-scoped alert count and a clickable list. */
export function NotificationBell({ className = 'size-9', iconClassName = 'size-[17px]', showBadge = true }: NotificationBellProps) {
  const navigate = useNavigate();
  const { items, count } = useNotifications();
  const [open, setOpen] = useState(false);

  const go = (item: NotificationItem) => {
    setOpen(false);
    navigate(item.href);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className={`relative ${className}`}
        aria-label={`Notifications (${count})`}
        onClick={() => setOpen(true)}
      >
        <Bell className={iconClassName} />
        {showBadge && count > 0 && (
          <span className="absolute right-1.5 top-1.5 grid min-w-3.5 place-items-center rounded-full bg-destructive px-0.5 text-[8px] font-bold leading-3 text-destructive-foreground">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Notifications</DialogTitle>
            <DialogDescription>{count === 0 ? 'Nothing needs attention right now.' : `${count} item${count === 1 ? '' : 's'} need attention.`}</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-1.5 overflow-y-auto">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item)}
                className="w-full rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold">{item.title}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold ${item.type === 'overdue' ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning'}`}>
                    {item.type === 'overdue' ? 'Overdue' : 'Stock'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{item.body}</p>
              </button>
            ))}
            {!items.length && (
              <p className="py-8 text-center text-[12px] text-muted-foreground">You’re all caught up.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
