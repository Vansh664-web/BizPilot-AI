import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { MORE_NAV, PILL_NAV, SETTINGS_ITEM } from '@/lib/navigation';
import { cn } from '@/lib/utils';

const ACTIONS = [...PILL_NAV, ...MORE_NAV, SETTINGS_ITEM];

export function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpenChange]);

  useEffect(() => { if (open) setSearch(''); }, [open]);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ACTIONS;
    return ACTIONS.filter((a) =>
      `${a.label} ${a.description}`.toLowerCase().includes(q),
    );
  }, [search]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-4 py-3">
          <DialogTitle className="flex items-center gap-2 text-sm">
            <Search className="size-4 text-muted-foreground" /> Global search
          </DialogTitle>
          <DialogDescription className="text-[11px]">
            Jump to any workspace. Press Esc to close.
          </DialogDescription>
        </DialogHeader>
        <div className="p-3">
          <Input
            autoFocus
            placeholder="Search modules, reports, settings…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) {
                navigate(results[0].href);
                onOpenChange(false);
              }
            }}
          />
          <div className="mt-3 max-h-[320px] space-y-1 overflow-y-auto">
            {results.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => { navigate(item.href); onOpenChange(false); }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                  'hover:bg-muted/70 focus-visible:bg-muted/70 focus-visible:outline-none',
                )}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary-2">
                  <item.icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium">{item.label}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{item.description}</span>
                </span>
                <CornerDownLeft className="size-3.5 text-muted-foreground/60" />
              </button>
            ))}
            {!results.length && (
              <p className="py-8 text-center text-[12px] text-muted-foreground">No matching destinations.</p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
