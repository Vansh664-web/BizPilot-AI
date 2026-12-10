import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { CopilotPanel } from '@/components/dashboard/copilot-panel';
import { PulseStrip } from '@/components/dashboard/pulse-strip';
import { DashboardAiOperatorCard } from '@/components/operator/ai-operator';
import { PageHeader } from '@/components/layout/page-header';
import { AreaSparkline } from '@/components/dashboard/sparkline';
import { useAuth } from '@/hooks/use-auth';
import { useAnimatedNumber } from '@/hooks/use-animated-number';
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
  categories?: Array<{ name: string; revenue: number; profit: number }>;
  cashFlow?: { paidAmount?: number; pendingAmount?: number; overdueAmount?: number; paidPct?: number; pendingPct?: number; overduePct?: number };
}

const RANGES = [
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'quarter', label: 'This Quarter' },
  { value: 'year', label: 'This Year' },
];

const CHART_COLORS = ['var(--color-chart-1)', 'var(--color-chart-2)', 'var(--color-chart-3)', 'var(--color-chart-4)', 'var(--color-chart-5)'];

interface KpiCard {
  label: string;
  value: number;
  icon: LucideIcon;
  color: string;
  bg: string;
  line: string;
  trend: number | null;
  sub?: string;
  series?: number[];
  sparkColor?: string;
  progress?: number;
}

export function DashboardPage() {
  const { session, user, activeBusiness } = useAuth();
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
  const categories = data?.categories ?? [];
  const categoryTotal = categories.reduce((sum, c) => sum + c.revenue, 0);

  // The current calendar month is partial. Sparklines use completed months only,
  // and the trend chart marks the partial point with an asterisk so a month-to-date
  // dip never reads as a collapse.
  const currentMonthKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);
  const completedMonths = useMemo(
    () => monthly.filter((m) => m.month !== currentMonthKey),
    [monthly, currentMonthKey],
  );
  const sparkMonths = completedMonths.length > 1 ? completedMonths : monthly;
  const monthlyChart = useMemo(
    () =>
      monthly.map((m) => ({
        ...m,
        monthShort: m.month === currentMonthKey ? `${m.month.slice(5)}*` : m.month.slice(5),
      })),
    [monthly, currentMonthKey],
  );

  const kpiCards = useMemo<KpiCard[]>(() => {
    const pending = kpis?.pendingReceivables ?? kpis?.totalReceivables ?? 0;
    const totalReceivables = kpis?.totalReceivables ?? 0;
    const collectedPct =
      typeof data?.cashFlow?.paidPct === 'number'
        ? Math.max(0, Math.min(100, data.cashFlow.paidPct))
        : totalReceivables > 0
          ? 0
          : 100;
    return [
      {
        label: 'Total Revenue',
        value: kpis?.revenue ?? 0,
        icon: IndianRupee,
        color: 'text-primary-2',
        bg: 'from-primary/20 to-primary/5',
        line: 'from-primary via-primary-2 to-transparent',
        trend: data?.trends?.revenue ?? null,
        series: sparkMonths.map((m) => m.revenue),
        sparkColor: 'var(--color-chart-1)',
      },
      {
        label: 'Net Profit',
        value: kpis?.netProfit ?? 0,
        icon: TrendingUp,
        color: (kpis?.netProfit ?? 0) >= 0 ? 'text-success' : 'text-destructive',
        bg: (kpis?.netProfit ?? 0) >= 0 ? 'from-success/20 to-success/5' : 'from-destructive/20 to-destructive/5',
        line: (kpis?.netProfit ?? 0) >= 0 ? 'from-success via-success/40 to-transparent' : 'from-destructive via-destructive/40 to-transparent',
        trend: data?.trends?.netProfit ?? null,
        sub: `${pct(kpis?.marginPct ?? 0, 2)} net margin`,
        series: sparkMonths.map((m) => m.netProfit),
        sparkColor: 'var(--color-chart-2)',
      },
      {
        label: 'Expenses',
        value: kpis?.expenses ?? 0,
        icon: Wallet,
        color: 'text-warning',
        bg: 'from-warning/20 to-warning/5',
        line: 'from-warning via-warning/40 to-transparent',
        trend: data?.trends?.expenses ?? null,
        series: sparkMonths.map((m) => m.expenses),
        sparkColor: 'var(--color-chart-4)',
      },
      {
        label: 'Pending Payments',
        value: pending,
        icon: CreditCard,
        color: kpis?.overdueOutstanding ? 'text-destructive' : 'text-info',
        bg: kpis?.overdueOutstanding ? 'from-destructive/20 to-destructive/5' : 'from-info/20 to-info/5',
        line: kpis?.overdueOutstanding ? 'from-destructive via-destructive/40 to-transparent' : 'from-info via-info/40 to-transparent',
        trend: null,
        sub: kpis?.overdueOutstanding ? `${inrCompact(kpis.overdueOutstanding)} overdue` : 'Awaiting collection',
        progress: collectedPct,
      },
    ];
  }, [kpis, data?.trends, data?.cashFlow, sparkMonths]);

  const fullName = (
    (session?.user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'there'
  ).trim();
  const firstName = fullName.split(/\s+/)[0].replace(/^./, (c) => c.toUpperCase());
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const rangeWord = { week: 'this week', month: 'this month', quarter: 'this quarter', year: 'this year' }[range];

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
      <div className="relative isolate flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-10 -z-10 h-44 overflow-hidden">
          <div className="animate-aurora absolute -left-16 top-0 size-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="animate-aurora absolute right-0 top-2 size-64 rounded-full bg-accent-rose/15 blur-3xl" style={{ animationDelay: '-7s' }} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-primary-2">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-success">
              <span className="relative flex size-1.5">
                <span className="animate-live-dot absolute inline-flex size-full rounded-full bg-success" />
                <span className="relative inline-flex size-1.5 rounded-full bg-success" />
              </span>
              Live
            </span>
          </div>
          <h1 className="mt-1.5 font-heading text-[26px] font-bold tracking-tight sm:text-[32px]">
            {greeting}, <span className="gradient-text">{firstName}</span>{' '}
            <span className="inline-block animate-float">👋</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {activeBusiness?.name ? (
              <>
                <span className="font-medium text-foreground/80">{activeBusiness.name}</span> ·{' '}
              </>
            ) : null}
            Here&apos;s how your business is performing {rangeWord}.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Select value={range} onValueChange={(v) => setRange(v as typeof range)}>
            <SelectTrigger className="h-9 w-[140px] rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              {RANGES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => setCopilotOpen((v) => !v)}>
            <Sparkles className="size-4" /> {copilotOpen ? 'Hide Copilot' : 'AI Copilot'}
          </Button>
        </div>
      </div>

      <PulseStrip
        healthScore={data?.health?.score}
        overdue={Number(kpis?.overdueOutstanding ?? 0)}
        lowStock={data?.alerts?.lowStock?.length ?? 0}
        collectedPct={data?.cashFlow?.paidPct}
      />

      <div className={cn('grid gap-6', copilotOpen && 'xl:grid-cols-[1fr_360px]')}>
        <div className="space-y-6 min-w-0">
          {/* KPI row */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {kpiCards.map((card, i) => (
              <Card key={card.label} className={cn('hover-lift group relative overflow-hidden animate-fade-slide-up', `stagger-${i + 1}`)}>
                <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r', card.line)} />
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[12px] font-medium text-muted-foreground">{card.label}</p>
                    <div className={cn('grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-110', card.bg)}>
                      <card.icon className={cn('size-[18px]', card.color)} />
                    </div>
                  </div>
                  <p
                    className={cn('mt-1 font-heading text-[24px] font-bold leading-tight tracking-tight num sm:text-[28px]', card.color)}
                    title={inr(card.value)}
                  >
                    <AnimatedINR value={card.value} compact />
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[11px]">
                    {typeof card.trend === 'number' && (
                      <span className={cn('inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold', card.trend >= 0 ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
                        {card.trend >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                        {Math.abs(card.trend).toFixed(1)}%
                      </span>
                    )}
                    {card.sub && <span className="truncate text-muted-foreground">{card.sub}</span>}
                  </div>

                  {card.series && card.series.length > 1 ? (
                    <div className="pointer-events-none -mx-1 mt-2 h-12">
                      <AreaSparkline data={card.series} color={card.sparkColor} height={48} />
                    </div>
                  ) : typeof card.progress === 'number' ? (
                    <div className="mt-4">
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-primary-2 transition-all duration-700"
                          style={{ width: `${card.progress}%` }}
                        />
                      </div>
                      <p className="mt-2 text-[10.5px] text-muted-foreground">
                        {card.progress.toFixed(0)}% of receivables collected
                      </p>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Charts row */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="hover-lift min-w-0 overflow-hidden lg:col-span-2 animate-fade-slide-up stagger-2">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between gap-3 text-[15px]">
                  <span>Sales Trend</span>
                  <span className="hidden items-center gap-3 text-[10.5px] font-normal text-muted-foreground sm:flex">
                    <LegendDot color="var(--color-chart-1)" label="Revenue" />
                    <LegendDot color="var(--color-chart-2)" label="Profit" />
                    <LegendDot color="var(--color-chart-4)" label="Expenses" />
                    <span className="text-muted-foreground/70">* MTD</span>
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 pt-2">
                <div className="h-[300px] min-w-0">
                  {monthly.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthlyChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                        <defs>
                          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.25} />
                            <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="monthShort" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={(v) => inrCompact(v)} width={60} />
                        <Tooltip content={<ChartTooltip />} />
                        <Area type="monotone" dataKey="revenue" name="Revenue" stroke="var(--color-chart-1)" strokeWidth={2.5} fill="url(#revGrad)" animationDuration={700} animationEasing="ease-out" />
                        <Area type="monotone" dataKey="netProfit" name="Net Profit" stroke="var(--color-chart-2)" strokeWidth={2} fill="url(#profitGrad)" animationDuration={700} animationEasing="ease-out" />
                        <Area type="monotone" dataKey="expenses" name="Expenses" stroke="var(--color-chart-4)" strokeWidth={1.5} fill="transparent" strokeDasharray="4 4" animationDuration={700} animationEasing="ease-out" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : <EmptyChart label="No trend data yet" />}
                </div>
                {monthly.some((m) => m.month === currentMonthKey) ? (
                  <p className="mt-1 text-[10px] text-muted-foreground">* Current month is month-to-date.</p>
                ) : null}
              </CardContent>
            </Card>

            <Card className="hover-lift flex min-w-0 flex-col lg:col-span-1 animate-fade-slide-up stagger-3">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between gap-2 text-[15px]">
                  <span>Revenue by Category</span>
                  <span className="text-[10.5px] font-normal text-muted-foreground">
                    Top {Math.min(categories.length, 4)}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col pt-1">
                {categories.length > 0 ? (
                  <>
                    <div className="relative h-[186px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categories}
                            dataKey="revenue"
                            nameKey="name"
                            innerRadius={56}
                            outerRadius={80}
                            paddingAngle={3}
                            cornerRadius={6}
                            stroke="none"
                            animationDuration={700}
                            animationEasing="ease-out"
                          >
                            {categories.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total</span>
                        <span className="font-heading text-[17px] font-bold num">{inrCompact(categoryTotal)}</span>
                      </div>
                    </div>
                    <div className="mt-2 space-y-1">
                      {categories.slice(0, 4).map((c, i) => {
                        const share = categoryTotal > 0 ? (c.revenue / categoryTotal) * 100 : 0;
                        return (
                          <div
                            key={c.name}
                            className={cn(
                              'animate-row -mx-1 flex items-center gap-2 rounded-md px-1 py-1 text-[11.5px] transition-colors hover:bg-surface-hover',
                              `stagger-${i + 1}`,
                            )}
                          >
                            <span className="size-2 shrink-0 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                            <span className="min-w-0 flex-1 truncate text-muted-foreground">{c.name}</span>
                            <span className="shrink-0 text-[10px] text-muted-foreground">{share.toFixed(0)}%</span>
                            <span className="w-14 shrink-0 text-right font-semibold num">{inrCompact(c.revenue)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/10">
                    <p className="text-[12.5px] text-muted-foreground">No category data yet</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Products + AI insights */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="hover-lift min-w-0 overflow-hidden lg:col-span-2 animate-fade-slide-up stagger-2">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between gap-2 text-[15px]">
                  <span>Top Products</span>
                  <span className="text-[11px] font-normal text-muted-foreground">By revenue</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[320px] min-w-0 pt-2">
                {(data?.bestSelling?.length ?? 0) > 0 ? (
                  <div className="h-full w-full min-w-0 overflow-hidden">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={(data?.bestSelling ?? []).slice(0, 5)} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={(v) => inrCompact(v)} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                          axisLine={false}
                          tickLine={false}
                          width={86}
                          tickFormatter={(v) => {
                            const label = String(v);
                            return label.length > 17 ? `${label.slice(0, 16)}…` : label;
                          }}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar dataKey="revenue" name="Revenue" radius={[0, 8, 8, 0]} fill="var(--color-chart-1)" animationDuration={700} animationEasing="ease-out">
                          {(data?.bestSelling ?? []).slice(0, 5).map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : <EmptyChart label="No sales data yet" />}
              </CardContent>
            </Card>

            <Card className="group relative flex h-full flex-col overflow-hidden border-accent-rose/25 animate-fade-slide-up stagger-3">
              <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-accent-rose/15 opacity-60 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
              <div className="pointer-events-none absolute -bottom-8 -left-8 size-24 rounded-full bg-primary/10 blur-2xl" />
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-rose/60 to-transparent" />
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <span className="grid size-7 place-items-center rounded-lg gradient-ai text-white shadow-md shadow-accent-rose/25">
                    <Sparkles className="size-3.5" />
                  </span>
                  AI Insights
                  <Badge variant="success" dot className="ml-auto text-[9px]">Live</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col space-y-3">
                {(data?.recommendations?.length ?? 0) > 0 ? (
                  data!.recommendations!.slice(0, 4).map((rec, i) => (
                    <div key={i} className={cn('animate-row flex gap-2.5 rounded-xl border border-accent-rose/15 bg-accent-rose-soft/60 p-3 text-[12.5px] leading-relaxed text-foreground/90 transition-colors hover:border-accent-rose/30 hover:bg-accent-rose-soft', `stagger-${i + 1}`)}>
                      <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-accent-rose/20 text-[9px] font-bold text-accent-rose-hover">
                        {i + 1}
                      </span>
                      <span>{rec}</span>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl border border-accent-rose/15 bg-accent-rose-soft/60 p-4 text-center">
                    <Sparkles className="mx-auto size-6 text-accent-rose" />
                    <p className="mt-2 text-sm font-medium">AI is watching your business</p>
                    <p className="mt-1 text-[12px] text-muted-foreground">Insights will appear here as your data grows.</p>
                  </div>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-auto w-full border-accent-rose/25 bg-accent-rose-soft/60 hover:bg-accent-rose-soft"
                  onClick={() => setCopilotOpen(true)}
                >
                  <Bot className="size-4" /> Ask AI Copilot
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Alerts + recent */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="hover-lift animate-fade-slide-up stagger-4">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <AlertTriangle className="size-4 text-accent-rose" /> Low Stock Alerts
                  {(data?.alerts?.lowStock?.length ?? 0) > 0 && (
                    <Badge variant="danger" className="ml-auto text-[9px]">{data!.alerts!.lowStock.length}</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(data?.alerts?.lowStock?.length ?? 0) > 0 ? (
                  data!.alerts!.lowStock.slice(0, 5).map((item, i) => (
                    <div key={i} className={cn('animate-row flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2.5 transition-colors hover:border-destructive/40', `stagger-${i + 1}`)}>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium">{item.name}</p>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1 w-20 overflow-hidden rounded-full bg-destructive/15" aria-hidden="true">
                            <div
                              className="h-full rounded-full bg-destructive/70"
                              style={{ width: `${item.min > 0 ? Math.min(100, Math.max(8, (item.stock / item.min) * 100)) : 8}%` }}
                            />
                          </div>
                          <p className="text-[10.5px] text-muted-foreground">{item.stock} / min {item.min}</p>
                        </div>
                      </div>
                      <Badge variant="danger" className="shrink-0">{item.stock} left</Badge>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-sm text-muted-foreground">All stock levels look healthy.</p>
                )}
              </CardContent>
            </Card>

            <Card className="hover-lift lg:col-span-2 animate-fade-slide-up stagger-5">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <Boxes className="size-4 text-primary-2" /> Recent Transactions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(data?.recentActivity?.length ?? 0) > 0 ? (
                  data!.recentActivity!.slice(0, 5).map((tx, i) => (
                    <div key={tx.id} className={cn('animate-row flex items-center gap-3 rounded-xl border border-border/60 px-3 py-2.5 transition-colors hover:bg-surface-hover', `stagger-${i + 1}`)}>
                      <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', tx.type === 'sale' ? 'bg-success/10 text-success' : 'bg-primary/10 text-primary-2')}>
                        {tx.type === 'sale' ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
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
  const display = useAnimatedNumber(value);
  return <>{compact ? inrCompact(display) : inr(display)}</>;
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-1.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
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
