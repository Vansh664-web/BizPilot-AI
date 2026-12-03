import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  Boxes,
  CreditCard,
  IndianRupee,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { CopilotPanel } from '@/components/dashboard/copilot-panel';
import { DashboardAiOperatorCard } from '@/components/operator/ai-operator';
import { PageHeader } from '@/components/layout/page-header';
import { apiFetch } from '@/lib/api';
import { inr, inrCompact, pct } from '@/lib/format';
import { cn } from '@/lib/utils';

interface MonthlyPoint { month: string; revenue: number; cogs: number; expenses: number; netProfit: number; }
interface DashboardData {
  range: string;
  periodStart?: string;
  periodEnd?: string;
  kpis: {
    revenue: number; cogs: number; expenses: number; netProfit: number; marginPct: number;
    pendingReceivables: number; productCount: number; lowStockCount: number;
    totalReceivables: number; overdueOutstanding: number;
  };
  trends?: Record<string, number | null>;
  health?: { score: number };
  recommendations?: string[];
  monthly: MonthlyPoint[];
  bestSelling?: Array<{ name: string; units: number; revenue: number }>;
  highestMargin?: Array<{ name: string; marginPct: number }>;
  alerts?: {
    lowStock: Array<{ name: string; stock: number; min: number }>;
    overdue: Array<{ name: string; outstanding: number; daysOverdue: number }>;
  };
  recentActivity?: Array<{ id: string; reference: string; party: string; date: string; amount: number; type: 'sale' | 'purchase'; status: string }>;
  topClients?: Array<{ id: string; name: string; revenue: number; outstanding: number; reliability: string }>;
}

const RANGES = [
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'quarter', label: 'This Quarter' },
  { value: 'year', label: 'This Year' },
];

const CHART_COLORS = ['var(--color-chart-1)', 'var(--color-chart-2)', 'var(--color-chart-3)', 'var(--color-chart-4)', 'var(--color-chart-5)'];

export function DashboardPage() {
  const [range, setRange] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);

  const load = async (r = range) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<DashboardData | { data: DashboardData }>(`/dashboard?range=${r}`);
      const payload = (res && typeof res === 'object' && 'data' in res && !('kpis' in res)) ? (res as any).data : res;
      setData(payload as DashboardData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(range); }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  const kpis = data?.kpis;
  const monthly = data?.monthly ?? [];

  const kpiCards = useMemo(() => [
    {
      label: 'Total Revenue',
      value: kpis?.revenue ?? 0,
      format: inrCompact,
      icon: IndianRupee,
      color: 'text-primary',
      bg: 'from-primary/20 to-primary/5',
      trend: data?.trends?.revenue ?? null,
    },
    {
      label: 'Net Profit',
      value: kpis?.netProfit ?? 0,
      format: inrCompact,
      icon: TrendingUp,
      color: (kpis?.netProfit ?? 0) >= 0 ? 'text-success' : 'text-destructive',
      bg: (kpis?.netProfit ?? 0) >= 0 ? 'from-success/20 to-success/5' : 'from-destructive/20 to-destructive/5',
      trend: data?.trends?.netProfit ?? null,
      sub: `${pct(kpis?.marginPct ?? 0)} margin`,
    },
    {
      label: 'Expenses',
      value: kpis?.expenses ?? 0,
      format: inrCompact,
      icon: Wallet,
      color: 'text-warning',
      bg: 'from-warning/20 to-warning/5',
      trend: data?.trends?.expenses ?? null,
    },
    {
      label: 'Pending Payments',
      value: kpis?.pendingReceivables ?? kpis?.totalReceivables ?? 0,
      format: inrCompact,
      icon: CreditCard,
      color: 'text-info',
      bg: 'from-info/20 to-info/5',
      trend: null,
      sub: kpis?.overdueOutstanding ? `${inrCompact(kpis.overdueOutstanding)} overdue` : undefined,
    },
  ], [kpis, data?.trends]);

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Overview" title="Dashboard" description="Your business at a glance." />
        <Card className="p-8 text-center">
          <AlertTriangle className="mx-auto size-10 text-warning" />
          <p className="mt-3 font-medium">Could not load dashboard</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <Button className="mt-4" onClick={() => void load()}><RefreshCw className="size-4" /> Retry</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Track revenue, profit, stock, and dues — all in real time."
        actions={
          <div className="flex items-center gap-2">
            <Select value={range} onValueChange={(v) => setRange(v as typeof range)}>
              <SelectTrigger className="h-9 w-[140px] rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                {RANGES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => setCopilotOpen((v) => !v)}>
              <Sparkles className="size-4" /> {copilotOpen ? 'Hide' : 'AI Copilot'}
            </Button>
          </div>
        }
      />

      <div className={cn('grid gap-6', copilotOpen && 'xl:grid-cols-[1fr_360px]')}>
        <div className="space-y-6 min-w-0">
          {/* KPI row */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpiCards.map((card, i) => (
              <Card key={card.label} className={cn('hover-lift overflow-hidden animate-fade-slide-up', `stagger-${i + 1}`)}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-muted-foreground">{card.label}</p>
                      <p className={cn('mt-2 font-heading text-2xl font-bold tracking-tight num', card.color)}>
                        <AnimatedINR value={card.value} compact />
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                        {typeof card.trend === 'number' && (
                          <span className={cn('inline-flex items-center gap-0.5 font-medium', card.trend >= 0 ? 'text-success' : 'text-destructive')}>
                            {card.trend >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                            {Math.abs(card.trend).toFixed(1)}%
                          </span>
                        )}
                        {card.sub && <span className="text-muted-foreground">{card.sub}</span>}
                      </div>
                    </div>
                    <div className={cn('grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br', card.bg)}>
                      <card.icon className={cn('size-5', card.color)} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Charts row */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="hover-lift lg:col-span-2 animate-fade-slide-up stagger-2">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-[15px]">
                  <span>Sales Trend</span>
                  <span className="text-[11px] font-normal text-muted-foreground">Revenue vs Expenses vs Profit</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[320px] pt-2">
                {monthly.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthly} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--color-chart-3)" stopOpacity={0.25} />
                          <stop offset="100%" stopColor="var(--color-chart-3)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={(v) => String(v).slice(5)} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={(v) => inrCompact(v)} width={60} />
                      <Tooltip content={<ChartTooltip />} />
                      <Area type="monotone" dataKey="revenue" name="Revenue" stroke="var(--color-chart-1)" strokeWidth={2.5} fill="url(#revGrad)" />
                      <Area type="monotone" dataKey="netProfit" name="Net Profit" stroke="var(--color-chart-3)" strokeWidth={2} fill="url(#profitGrad)" />
                      <Area type="monotone" dataKey="expenses" name="Expenses" stroke="var(--color-chart-4)" strokeWidth={1.5} fill="transparent" strokeDasharray="4 4" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : <EmptyChart label="No trend data yet" />}
              </CardContent>
            </Card>

            <Card className="hover-lift animate-fade-slide-up stagger-3">
              <CardHeader className="pb-2">
                <CardTitle className="text-[15px]">Top Products</CardTitle>
              </CardHeader>
              <CardContent className="h-[320px] pt-2">
                {(data?.bestSelling?.length ?? 0) > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={(data?.bestSelling ?? []).slice(0, 5)} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={(v) => inrCompact(v)} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={90} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="revenue" name="Revenue" radius={[0, 8, 8, 0]} fill="#6366f1">
                        {(data?.bestSelling ?? []).slice(0, 5).map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyChart label="No sales data yet" />}
              </CardContent>
            </Card>
          </div>

          {/* Alerts + Recent + AI */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="hover-lift animate-fade-slide-up stagger-4">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <AlertTriangle className="size-4 text-warning" /> Low Stock Alerts
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(data?.alerts?.lowStock?.length ?? 0) > 0 ? (
                  data!.alerts!.lowStock.slice(0, 5).map((item, i) => (
                    <div key={i} className="flex items-center justify-between rounded-xl border border-warning/15 bg-warning/5 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium">{item.name}</p>
                        <p className="text-[11px] text-muted-foreground">Min: {item.min}</p>
                      </div>
                      <Badge variant="warning" className="shrink-0">{item.stock} left</Badge>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-sm text-muted-foreground">All stock levels look healthy.</p>
                )}
              </CardContent>
            </Card>

            <Card className="hover-lift animate-fade-slide-up stagger-5">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <Boxes className="size-4 text-primary" /> Recent Transactions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(data?.recentActivity?.length ?? 0) > 0 ? (
                  data!.recentActivity!.slice(0, 5).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 px-3 py-2.5 transition-colors hover:bg-muted/30">
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium">{tx.party || tx.reference}</p>
                        <p className="text-[11px] text-muted-foreground">{tx.reference} · {tx.date ? new Date(tx.date).toLocaleDateString('en-IN') : ''}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={cn('text-[12.5px] font-semibold num', tx.type === 'sale' ? 'text-success' : 'text-foreground')}>{inr(tx.amount)}</p>
                        <Badge variant={tx.status === 'paid' || tx.status === 'completed' ? 'success' : tx.status === 'overdue' ? 'danger' : 'warning'} dot className="mt-0.5 px-1.5 py-0 text-[9px] capitalize">
                          {tx.status}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-sm text-muted-foreground">No recent transactions.</p>
                )}
              </CardContent>
            </Card>

            <Card className="hover-lift animate-fade-slide-up stagger-6 relative overflow-hidden border-primary/20">
              <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-primary/15 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-8 -left-8 size-24 rounded-full bg-info/10 blur-2xl" />
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <span className="grid size-7 place-items-center rounded-lg gradient-primary text-white"><Sparkles className="size-3.5" /></span>
                  AI Insights
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {(data?.recommendations?.length ?? 0) > 0 ? (
                  data!.recommendations!.slice(0, 4).map((rec, i) => (
                    <div key={i} className="flex gap-2.5 rounded-xl border border-primary/10 bg-primary/5 p-3 text-[12.5px] leading-relaxed text-foreground/90">
                      <Bot className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{rec}</span>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl border border-primary/10 bg-primary/5 p-4 text-center">
                    <Sparkles className="mx-auto size-6 text-primary/60" />
                    <p className="mt-2 text-sm font-medium">AI is watching your business</p>
                    <p className="mt-1 text-[12px] text-muted-foreground">Insights will appear here as your data grows.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* AI Operator card - preserved feature */}
          <DashboardAiOperatorCard />
        </div>

        {copilotOpen && (
          <div className="hidden xl:block animate-fade-slide-up">
            <div className="sticky top-20">
              <CopilotPanel onClose={() => setCopilotOpen(false)} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AnimatedINR({ value, compact }: { value: number; compact?: boolean }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const target = Number(value) || 0;
    const duration = 700;
    const start = performance.now();
    const from = 0;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{compact ? inrCompact(display) : inr(display)}</>;
}

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-popover/95 px-3 py-2 shadow-xl backdrop-blur-md">
      <p className="mb-1 text-[11px] font-medium text-muted-foreground">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2 text-[12px]">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}:</span>
          <span className="font-semibold num">{inr(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/10">
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[132px] rounded-2xl" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[360px] rounded-2xl lg:col-span-2" />
        <Skeleton className="h-[360px] rounded-2xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[280px] rounded-2xl" />)}
      </div>
    </div>
  );
}
