import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  CircleDashed,
  Database,
  Loader2,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/primitives';
import { inr, pct } from '@/lib/format';
import { cn } from '@/lib/utils';

interface HealthResponse {
  ok: boolean;
  name: string;
  version: string;
  phase: string;
  env: string;
  services: {
    supabase: 'configured' | 'missing';
    gemini: 'configured' | 'missing';
  };
  time: string;
}

type ServiceState = 'configured' | 'missing' | 'offline' | 'loading';

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'offline'>('loading');

  async function loadHealth(signal?: AbortSignal) {
    try {
      const response = await fetch('/api/health', { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as HealthResponse;
      setHealth(data);
      setState('live');
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
      setState('offline');
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadHealth(controller.signal);
    return () => controller.abort();
  }, []);

  const apiState: ServiceState = state === 'live' ? 'configured' : state === 'loading' ? 'loading' : 'offline';
  const supabaseState: ServiceState =
    state === 'live' ? (health?.services.supabase ?? 'missing') : state === 'loading' ? 'loading' : 'offline';
  const geminiState: ServiceState =
    state === 'live' ? (health?.services.gemini ?? 'missing') : state === 'loading' ? 'loading' : 'offline';

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-56 left-1/2 h-[540px] w-[900px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -right-32 top-1/3 size-80 rounded-full bg-chart-2/10 blur-3xl" />
        <div className="grid-bg absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
      </div>

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
            <span className="text-[13px] font-extrabold tracking-tight">BP</span>
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight">BizPilot AI</p>
            <p className="text-[11px] text-muted-foreground">Business OS for Indian trade</p>
          </div>
        </div>

        <Badge variant="outline" className="gap-1.5 bg-card/70 backdrop-blur">
          <span className="relative flex size-1.5">
            <span
              className={cn(
                'absolute inline-flex size-full animate-ping rounded-full opacity-75',
                state === 'live' ? 'bg-success' : state === 'offline' ? 'bg-destructive' : 'bg-warning',
              )}
            />
            <span
              className={cn(
                'relative inline-flex size-1.5 rounded-full',
                state === 'live' ? 'bg-success' : state === 'offline' ? 'bg-destructive' : 'bg-warning',
              )}
            />
          </span>
          Phase 0 · Foundation
        </Badge>
      </header>

      <main className="relative z-10 mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-8 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:pb-24 lg:pt-14">
        <section className="flex flex-col justify-center">
          <Badge variant="success" className="mb-5 w-fit gap-1.5 px-3 py-1">
            <Zap className="size-3" />
            Built for Indian trade
          </Badge>

          <h1 className="max-w-xl text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
            Run your business on
            <span className="bg-gradient-to-r from-primary to-chart-2 bg-clip-text text-transparent">
              {' '}
              real numbers.
            </span>
          </h1>

          <p className="mt-4 max-w-xl text-balance text-base leading-relaxed text-muted-foreground sm:text-lg">
            Billing, stock, udhaar, GST and profit — in one clean workspace, with an AI partner that
            tells you what to fix before the month ends.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {['GST invoices', 'COGS & margins', 'Receivables', 'Stock alerts', 'Gemini insights'].map(
              (item) => (
                <span
                  key={item}
                  className="rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur"
                >
                  {item}
                </span>
              ),
            )}
          </div>

          <div className="mt-9 grid gap-3 sm:grid-cols-2">
            <SampleMetric
              label="Revenue · this month"
              value={inr(1_285_000)}
              delta="+18.4%"
              hint="vs last month"
              positive
            />
            <SampleMetric label="Gross margin" value={pct(34.2)} delta="+2.1 pts" hint="COGS adjusted" positive />
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Sparkles className="size-3" />
            Sample metrics — rendered with the Indian numbering system (₹1,25,000).
          </p>
        </section>

        <section className="flex flex-col justify-center">
          <Card className="overflow-hidden shadow-xl shadow-slate-900/5">
            <CardHeader className="gap-2 border-b border-border bg-card/80">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">Workspace setup</CardTitle>
                  <CardDescription className="mt-1">
                    Live checks from the API. Keys stay on the server.
                  </CardDescription>
                </div>
                <StatusPill state={state} />
              </div>
            </CardHeader>

            <CardContent className="space-y-1 pt-5">
              <ServiceRow
                icon={<Server className="size-4" />}
                title="API server"
                subtitle="Express 5 · /api/health"
                state={apiState}
              />
              <ServiceRow
                icon={<Database className="size-4" />}
                title="Supabase"
                subtitle="Postgres · Auth · Storage · RLS"
                state={supabaseState}
              />
              <ServiceRow
                icon={<Sparkles className="size-4" />}
                title="Gemini"
                subtitle="Insights · chat · OCR extraction"
                state={geminiState}
              />

              <Separator className="my-4" />

              <div className="rounded-lg border border-dashed border-border bg-muted/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Next step
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                  Add your Supabase keys to <code className="num rounded bg-card px-1.5 py-0.5 text-[12px]">.env</code>{' '}
                  — then we apply the schema, enable RLS and seed a demo business.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 gap-1.5"
                  onClick={() => void loadHealth()}
                  disabled={state === 'loading'}
                >
                  {state === 'loading' ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="size-3.5" />
                  )}
                  Re-run checks
                </Button>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-success/5 p-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  Service-role and Gemini keys never reach the browser. Every business table is
                  guarded by Row Level Security.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span>React 19</span>
            <Dot />
            <span>Vite 7</span>
            <Dot />
            <span>Tailwind v4</span>
            <Dot />
            <span>Express 5</span>
            <Dot />
            <span>Supabase</span>
            <Dot />
            <span>Gemini</span>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border/70 bg-card/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 py-5 text-[11px] text-muted-foreground sm:flex-row sm:px-8">
          <p>© 2026 BizPilot AI · Your Business. Your Data. Your AI Growth Partner.</p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="size-3" />
            Server-side AI · RLS on every table
          </p>
        </div>
      </footer>
    </div>
  );
}

function ServiceRow({
  icon,
  title,
  subtitle,
  state,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  state: ServiceState;
}) {
  const meta: Record<ServiceState, { label: string; className: string; icon: React.ReactNode }> = {
    configured: {
      label: 'Ready',
      className: 'bg-success/10 text-success border-success/20',
      icon: <CheckCircle2 className="size-3" />,
    },
    missing: {
      label: 'Add keys',
      className: 'bg-warning/10 text-amber-700 border-warning/30 dark:text-warning',
      icon: <CircleDashed className="size-3" />,
    },
    offline: {
      label: 'Offline',
      className: 'bg-destructive/10 text-destructive border-destructive/20',
      icon: <CircleDashed className="size-3" />,
    },
    loading: {
      label: 'Checking',
      className: 'bg-muted text-muted-foreground border-border',
      icon: <Loader2 className="size-3 animate-spin" />,
    },
  };

  const current = meta[state];

  return (
    <div className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
      <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/40 text-muted-foreground">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="truncate text-[11.5px] text-muted-foreground">{subtitle}</p>
      </div>
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
          current.className,
        )}
      >
        {current.icon}
        {current.label}
      </span>
    </div>
  );
}

function StatusPill({ state }: { state: 'loading' | 'live' | 'offline' }) {
  if (state === 'loading') {
    return (
      <Badge variant="outline" className="gap-1.5 text-muted-foreground">
        <Loader2 className="size-3 animate-spin" />
        Checking
      </Badge>
    );
  }
  if (state === 'offline') {
    return (
      <Badge variant="danger" className="gap-1.5">
        <CircleDashed className="size-3" />
        API offline
      </Badge>
    );
  }
  return (
    <Badge variant="success" className="gap-1.5">
      <CheckCircle2 className="size-3" />
      API live
    </Badge>
  );
}

function SampleMetric({
  label,
  value,
  delta,
  hint,
  positive,
}: {
  label: string;
  value: string;
  delta: string;
  hint: string;
  positive?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/80 p-4 backdrop-blur transition-shadow hover:shadow-md hover:shadow-slate-900/5">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="num mt-1.5 text-2xl font-semibold tracking-tight">{value}</p>
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium',
            positive ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive',
          )}
        >
          <TrendingUp className="size-3" />
          {delta}
        </span>
        <span className="text-muted-foreground">{hint}</span>
        <ArrowUpRight className="ml-auto size-3.5 text-muted-foreground/60" />
      </div>
    </div>
  );
}

function Dot() {
  return <span className="text-border">·</span>;
}
