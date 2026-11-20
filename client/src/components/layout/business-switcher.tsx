import { Check, ChevronDown, Plus, Settings2 } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { ACTIVE_BUSINESS } from '@/lib/app-config';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function BusinessSwitcher() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 max-w-[168px] items-center gap-2 rounded-lg border border-border bg-card px-2 text-left shadow-xs outline-none transition-colors hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/25 sm:max-w-[220px]"
          aria-label="Switch business"
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-[10px] font-bold text-primary">
            {ACTIVE_BUSINESS.initials}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[11.5px] font-semibold">{ACTIVE_BUSINESS.name}</span>
            <span className="hidden truncate text-[10px] text-muted-foreground sm:block">
              {ACTIVE_BUSINESS.meta}
            </span>
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Workspace</DropdownMenuLabel>
        <DropdownMenuItem className="gap-2.5 py-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-[10px] font-bold text-primary">
            {ACTIVE_BUSINESS.initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium">{ACTIVE_BUSINESS.name}</span>
            <span className="block truncate text-[11px] text-muted-foreground">
              Owner · {ACTIVE_BUSINESS.plan}
            </span>
          </span>
          <Check className="size-4 text-primary" />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() =>
            toast.info('Business settings', {
              description: 'Profile, GSTIN and tax settings arrive in Phase 2.',
            })
          }
        >
          <Settings2 />
          Business settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() =>
            toast.info('Multiple businesses', {
              description: 'Multi-business switching is enabled once auth is wired.',
            })
          }
        >
          <Plus />
          Add another business
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
