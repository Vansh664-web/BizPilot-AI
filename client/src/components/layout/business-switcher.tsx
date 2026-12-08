import { useNavigate } from 'react-router-dom';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { BusinessSummary, useAuth } from '@/hooks/use-auth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'B';
}

export function BusinessSwitcher() {
  const { activeBusiness, businesses, setActiveBusinessId } = useAuth();
  const navigate = useNavigate();

  return (
    <BusinessSwitcherInner
      activeBusiness={activeBusiness}
      businesses={businesses}
      onSelect={setActiveBusinessId}
      onAddNew={() => navigate('/onboarding?new=1')}
    />
  );
}

function BusinessSwitcherInner({
  activeBusiness,
  businesses,
  onSelect,
  onAddNew,
}: {
  activeBusiness: BusinessSummary | null;
  businesses: BusinessSummary[];
  onSelect: (id: string) => void;
  onAddNew: () => void;
}) {
  const displayName = activeBusiness?.name ?? 'Add a business';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex min-w-0 max-w-[150px] items-center gap-1.5 rounded-lg border border-border/70 bg-card px-1.5 py-1.5 text-left transition-colors hover:bg-muted/50 sm:max-w-[220px] sm:gap-2 sm:px-2"
          aria-label="Switch business"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-[9px] font-bold text-primary-2 sm:size-8">
            {activeBusiness ? initials(activeBusiness.name) : <Plus className="size-3.5" />}
          </span>
          <span className="hidden min-w-0 flex-1 sm:block">
            <span className="block truncate text-[12.5px] font-semibold">{displayName}</span>
            <span className="block truncate text-[10px] capitalize text-muted-foreground">
              {activeBusiness?.business_type ?? 'Set up workspace'}
            </span>
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        {businesses.map((b) => (
          <DropdownMenuItem key={b.id} onSelect={() => onSelect(b.id)} className="gap-2.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-[9px] font-bold text-primary-2">
              {initials(b.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium">{b.name}</span>
              <span className="block truncate text-[10.5px] capitalize text-muted-foreground">
                {b.business_type} · {b.currency}
              </span>
            </span>
            {b.id === activeBusiness?.id && <Check className="size-3.5 text-primary-2" />}
          </DropdownMenuItem>
        ))}
        {!businesses.length && (
          <p className="px-2 py-2 text-[11.5px] text-muted-foreground">No workspaces yet.</p>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onAddNew} className="gap-2.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
            <Plus className="size-3" />
          </span>
          <span className="text-[12px] font-medium">Add another business</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
