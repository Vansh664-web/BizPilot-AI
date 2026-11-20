import { useNavigate } from 'react-router-dom';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { BusinessSummary, useAuth } from '@/hooks/use-auth';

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
  const displayMeta = activeBusiness?.business_type ?? 'Set up workspace';
  const canAdd = !activeBusiness && businesses.length === 0;

  return (
    <div className="rounded-xl border border-border bg-card shadow-xs">
      <button
        type="button"
        onClick={() => onAddNew()}
        className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/40"
        aria-label="Add a new business"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary/10 text-[10px] font-bold text-primary">
          {activeBusiness ? initials(activeBusiness.name) : <Plus className="size-3.5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-semibold">{displayName}</span>
          <span className="block truncate text-[10.5px] capitalize text-muted-foreground">
            {displayMeta}
          </span>
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
      </button>
      {businesses.length > 0 && (
        <div className="border-t border-border/70 p-1">
          {businesses.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onSelect(b.id)}
              className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/40"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-[9px] font-bold text-primary">
                {initials(b.name)}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[12px] font-medium">{b.name}</span>
                <span className="block truncate text-[10px] capitalize text-muted-foreground">
                  {b.business_type} · {b.currency}
                </span>
              </span>
              {b.id === activeBusiness?.id && <Check className="size-3.5 text-primary" />}
            </button>
          ))}
        </div>
      )}
      <div className="border-t border-border/70 p-1">
        <button
          type="button"
          onClick={onAddNew}
          className={`flex w-full items-center gap-3 rounded-md px-2 py-1.5 ${
            canAdd ? 'mt-0' : ''
          } transition-colors hover:bg-muted/40`}
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
            <Plus className="size-3" />
          </span>
          <span className="text-[12px] font-medium text-muted-foreground">Add another business</span>
        </button>
      </div>
    </div>
  );
}
