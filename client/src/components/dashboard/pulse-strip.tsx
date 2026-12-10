import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowUpRight, PackageSearch, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { inrCompact } from '@/lib/format';
import { useAnimatedNumber } from '@/hooks/use-animated-number';

interface PulseStripProps {
  healthScore?: number;
  overdue: number;
  lowStock: number;
  collectedPct?: number;
  loading?: boolean;
}

/** Four live status tiles between the greeting and the KPI cards. */
export function PulseStrip({ healthScore, overdue, lowStock, collectedPct, loading }: PulseStripProps) {
  const score = useAnimatedNumber(healthScore ?? 0, 900);
  const overdueValue = useAnimatedNumber(overdue);
  const stockValue = useAnimatedNumber(lowStock);
  const collected = useAnimatedNumber(collectedPct ?? 0, 900);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[92px] skeleton-shimmer rounded-xl border border-border bg-muted" />
        ))}
      </div>
    );
  }

  const health = healthScore ?? 0;
  const tone =
    health >= 75
      ? { color: 'var(--success)', label: 'Healthy', text: 'text-success', ring: 'ring-success/20' }
      : health >= 50
        ? { color: 'var(--warning)', label: 'Watch closely', text: 'text-warning', ring: 'ring-warning/25' }
        : { color: 'var(--destructive)', label: 'Needs attention', text: 'text-destructive', ring: 'ring-destructive/25' };

  const radius = 19;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Tile className="animate-fade-slide-up stagger-1" ring={tone.ring}>
        <div className="flex items-center gap-3">
          <div className="relative grid size-12 shrink-0 place-items-center">
            <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
              <circle cx="24" cy="24" r={radius} fill="none" stroke="var(--muted)" strokeWidth="4" />
              <circle
                cx="24"
                cy="24"
                r={radius}
                fill="none"
                stroke={tone.color}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference - (score / 100) * circumference * (mounted ? 1 : 0)}
                style={{ transition: 'stroke-dashoffset 900ms var(--ease-out)' }}
              />
            </svg>
            <span className="num font-heading text-[15px] font-bold">{Math.round(score)}</span>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Business health</p>
            <p className={cn('truncate text-[13px] font-semibold', tone.text)}>{tone.label}</p>
            <p className="text-[10.5px] text-muted-foreground">{Math.round(score)} / 100</p>
          </div>
        </div>
      </Tile>

      <Tile className="animate-fade-slide-up stagger-2" ring="ring-destructive/20">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Overdue payments</p>
            <p className={cn('num mt-1 font-heading text-xl font-bold tracking-tight', overdue > 0 ? 'text-destructive' : 'text-success')}>
              {overdue > 0 ? inrCompact(overdueValue) : 'Clear'}
            </p>
            <p className="mt-0.5 text-[10.5px] text-muted-foreground">
              {overdue > 0 ? 'Chase these first' : 'Nothing overdue'}
            </p>
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive">
            <Wallet className="size-4" />
          </span>
        </div>
        <Link
          to="/app/clients"
          className="mt-2 inline-flex items-center gap-0.5 text-[10.5px] font-medium text-primary-2 hover:underline"
        >
          View customers <ArrowUpRight className="size-3" />
        </Link>
      </Tile>

      <Tile className="animate-fade-slide-up stagger-3" ring="ring-warning/20">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Low stock</p>
            <p className={cn('num mt-1 font-heading text-xl font-bold tracking-tight', lowStock > 0 ? 'text-warning' : 'text-success')}>
              {Math.round(stockValue)} <span className="text-[12px] font-medium text-muted-foreground">SKUs</span>
            </p>
            <p className="mt-0.5 text-[10.5px] text-muted-foreground">
              {lowStock > 0 ? 'Below reorder point' : 'All levels healthy'}
            </p>
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-warning/10 text-warning">
            <PackageSearch className="size-4" />
          </span>
        </div>
        <Link
          to="/app/inventory"
          className="mt-2 inline-flex items-center gap-0.5 text-[10.5px] font-medium text-primary-2 hover:underline"
        >
          Restock now <ArrowUpRight className="size-3" />
        </Link>
      </Tile>

      <Tile className="animate-fade-slide-up stagger-4" ring="ring-primary/20">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Receivables collected</p>
            <p className="num mt-1 font-heading text-xl font-bold tracking-tight text-primary-2">
              {Math.round(collected)}%
            </p>
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary-2">
            <Activity className="size-4" />
          </span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-primary-2"
            style={{ width: mounted ? `${Math.min(100, Math.max(0, collected))}%` : '0%', transition: 'width 900ms var(--ease-out)' }}
          />
        </div>
        <p className="mt-1.5 text-[10.5px] text-muted-foreground">Share of receivables already paid</p>
      </Tile>
    </div>
  );
}

function Tile({
  className,
  ring,
  children,
}: {
  className?: string;
  ring: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-xl border border-border bg-card p-3.5 shadow-[var(--elevation-1)] ring-1 ring-inset transition-colors duration-200 hover:border-primary-2/30',
        ring,
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      {children}
    </div>
  );
}
