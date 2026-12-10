import {
  CheckCircle2,
  CircleDashed,
  Loader2,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Database,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Health, HealthState } from '@/hooks/use-health';
import {
  getServiceStatuses,
  statusLabel,
  statusTone,
  type ServiceInfo,
  type ServiceStatus,
} from '@/lib/service-status';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

const SERVICE_ICONS: Record<ServiceInfo['key'], LucideIcon> = {
  api: Server,
  supabase: Database,
  gemini: Sparkles,
};

const STATUS_ICONS: Record<ServiceStatus, LucideIcon> = {
  ready: CheckCircle2,
  missing: CircleDashed,
  offline: CircleDashed,
  checking: Loader2,
};

export function SetupDialog({
  open,
  onOpenChange,
  state,
  health,
  onRetry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: HealthState;
  health: Health | null;
  onRetry: () => void;
}) {
  const services = getServiceStatuses(state, health);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Connect your workspace</DialogTitle>
          <DialogDescription>
            Two env files and one SQL file. Secrets stay on the server — only{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-[11px]">VITE_*</code> values reach the
            browser.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-1.5">
          {services.map((service) => {
            const Icon = SERVICE_ICONS[service.key];
            const StatusIcon = STATUS_ICONS[service.status];
            return (
              <div
                key={service.key}
                className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3 py-2"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{service.label}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {service.description}
                  </span>
                </span>
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium',
                    statusTone(service.status),
                  )}
                >
                  <StatusIcon className={cn('size-3', service.status === 'checking' && 'animate-spin')} />
                  {statusLabel(service.status)}
                </span>
              </div>
            );
          })}
        </div>

        <div className="space-y-3">
          <div>
            <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold">
              <span className="grid size-4 place-items-center rounded-full bg-primary/10 text-[9px] font-bold text-primary-2">
                1
              </span>
              Browser keys — <code className="text-[11px] text-muted-foreground">client/.env</code>
            </p>
            <pre className="overflow-x-auto rounded-lg border border-border bg-background p-3 text-[11px] leading-relaxed text-foreground">
              <code>{`cp client/.env.example client/.env
# Fill in every VITE_* value from your Supabase project.
# VITE_API_URL is optional in development (Vite proxies /api).`}</code>
            </pre>
          </div>

          <div>
            <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold">
              <span className="grid size-4 place-items-center rounded-full bg-primary/10 text-[9px] font-bold text-primary-2">
                2
              </span>
              Server keys — <code className="text-[11px] text-muted-foreground">server/.env</code>
            </p>
            <pre className="overflow-x-auto rounded-lg border border-border bg-background p-3 text-[11px] leading-relaxed text-foreground">
              <code>{`cp server/.env.example server/.env
# Fill in the Supabase, database and Gemini values.
# The exact variable names are documented in README.md.
# Never prefix a secret with VITE_.`}</code>
            </pre>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Apply <code className="text-foreground">supabase/schema.sql</code>, then restart the API.
              Re-run the checks to confirm all three services are live.
            </p>
          </div>
        </div>

        <DialogFooter className="items-center sm:justify-between">
          <Badge variant="outline" className="gap-1.5">
            {services.filter((service) => service.status === 'ready').length} of 3 ready
          </Badge>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onRetry} disabled={state === 'loading'}>
              {state === 'loading' ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              Re-run checks
            </Button>
            <Button size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
