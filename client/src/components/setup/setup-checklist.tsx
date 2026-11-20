import { ArrowUpRight, CheckCircle2, CircleDashed, Database, Loader2, Server, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { Health, HealthState } from '@/hooks/use-health';
import {
  getServiceStatuses,
  readyCount,
  statusLabel,
  statusTone,
  type ServiceInfo,
  type ServiceStatus,
} from '@/lib/service-status';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

const ICONS: Record<ServiceInfo['key'], LucideIcon> = {
  api: Server,
  supabase: Database,
  gemini: Sparkles,
};

const STATUS_ICON: Record<ServiceStatus, LucideIcon> = {
  ready: CheckCircle2,
  missing: CircleDashed,
  offline: CircleDashed,
  checking: Loader2,
};

export function SetupChecklist({
  state,
  health,
  onRetry,
  onOpenSetup,
}: {
  state: HealthState;
  health: Health | null;
  onRetry: () => void;
  onOpenSetup: () => void;
}) {
  const services = getServiceStatuses(state, health);
  const ready = readyCount(services);
  const allReady = ready === services.length;

  return (
    <Card className="flex flex-col">
      <CardHeader className="border-b border-border/70 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-[15px]">Workspace setup</CardTitle>
            <CardDescription className="mt-1">Three checks before live data.</CardDescription>
          </div>
          <span
            className={cn(
              'rounded-full border px-2 py-0.5 text-[10.5px] font-semibold',
              allReady
                ? 'border-success/20 bg-success/10 text-success'
                : 'border-warning/30 bg-warning/10 text-amber-700',
            )}
          >
            {ready}/3
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2 pt-4">
        {services.map((service) => {
          const Icon = ICONS[service.key];
          const StatusIcon = STATUS_ICON[service.status];
          return (
            <div key={service.key} className="flex items-center gap-2.5">
              <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-muted/40 text-muted-foreground">
                <Icon className="size-3.5" />
              </div>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium">{service.label}</span>
                <span className="block truncate text-[10.5px] text-muted-foreground">
                  {service.description}
                </span>
              </span>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium',
                  statusTone(service.status),
                )}
              >
                <StatusIcon className={cn('size-2.5', service.status === 'checking' && 'animate-spin')} />
                {statusLabel(service.status)}
              </span>
            </div>
          );
        })}

        <Separator className="my-2" />

        {allReady ? (
          <div className="flex items-start gap-2 rounded-lg bg-success/5 p-2.5">
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Connected. Apply the schema and seed data to start working with real numbers.
            </p>
          </div>
        ) : (
          <Button variant="outline" size="sm" className="w-full justify-between" onClick={onOpenSetup}>
            Open setup guide
            <ArrowUpRight className="size-3.5" />
          </Button>
        )}

        <button
          type="button"
          onClick={onRetry}
          disabled={state === 'loading'}
          className="mt-1 inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          {state === 'loading' ? (
            <Loader2 className="size-3 animate-spin" />
          ) : (
            <Sparkles className="size-3" />
          )}
          Re-run live checks
        </button>
      </CardContent>
    </Card>
  );
}
