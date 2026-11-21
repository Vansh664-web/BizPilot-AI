import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  TrendingUp,
  TrendingDown,
  Receipt,
  Package,
  ChevronRight,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/layout/page-header';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { inr, inrCompact, qty } from '@/lib/format';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface MonthlyPoint {
  month: string;
  revenue: number;
  cogs: number;
  expenses: number;
  netProfit: number;
}

interface Kpis {
  revenue: number;
  cogs: number;
  expenses: number;
  netProfit: number;
  marginPct: number;
  pendingReceivables: number;
  productCount: number;
  lowStockCount: number;
  totalReceivables: number;
  overdueOutstanding: number;
}

interface DashboardData {
  range: string;
  kpis: Kpis;
  prev: Kpis;
  trends: Record<string, number | null>;
  health: { score: number };
  recommendations: string[];
  monthly: MonthlyPoint[];
  bestSelling: Array<{ name: string; units: number; revenue: number }>;
  highestMargin: Array<{ name: string; marginPct: number }>;
  alerts: {
    lowStock: Array<{ name: string; stock: number; min: number }>;
    overdue: Array<{ name: string; outstanding: number; daysOverdue: number }>;
  };
}

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'quarter', label: 'Last Quarter' },
  { value: 'year', label: 'This Year' },
] as const;

export function DashboardPage() {
  const navigate = useNavigate();
  const { activeBusinessId } = useAuth();
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('month');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<DashboardData>(`/dashboard?range=${range}`);
      setData(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load dashboard data.';
      toast.error('Could not load dashboard data', { description: message });
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    if (!activeBusinessId) return;
    void load();
  }, [load, activeBusinessId]);

  const handleLoadDemo = async () => {
    setSeeding(true);
    try {
      const res = await apiFetch<{ seeded: boolean; invoices: number }>('/demo/data', { method: 'POST' });
      if (res.seeded) {
        toast.success(`Loaded demo data — ${res.invoices} invoices seeded over the last 90 days.`);
        await load();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load demo data.';
      toast.error('Could not seed demo data', { description: message });
    } finally {
      setSeeding(false);
    }
  };

  const hasData = data ? data.kpis.revenue > 0 : false;

  const emptyState = !loading && !hasData ? (
    <Card className="border-dashed border-border/60">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
        <div className="grid size-14 place-items-center rounded-xl border border-border bg-muted/40">
          <Receipt className="size-6 text-muted-foreground" />
        </div>
        <h2 className="mt-2 text-base font-semibold">Your dashboard is waiting.</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Add your first invoices and purchase bills, and everything below lights up.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Button onClick={() => navigate('/app/transactions')} variant="outline">
            <Receipt className="size-3.5" />
            Add your first invoice
          </Button>
          <Button onClick={handleLoadDemo} disabled={seeding}>
            <Boxes className="size-3.5" />
            {seeding ? 'Seeding demo data…' : 'Load 90 days of demo data'}
          </Button>
        </div>
      </CardContent>
    </Card>
  ) : null;


  return (
    <div className="space-y-6">
      {/* --- Top filter bar --- */}
      <PageHeader
        eyebrow="Overview"
        title="Business Dashboard"
        description="Your complete business picture in one glance — revenue, profit, stock and cash flow."
        actions={
          <Select value={range} onValueChange={(v) => setRange(v as typeof range)}>
            <SelectTrigger className="w-[170px]">
              <SelectValue placeholder={`Period: ${range}`} />
            </SelectTrigger>
            <SelectContent>
              {RANGES.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        {!hasData && data && (
          <Button variant="outline" size="sm" onClick={handleLoadDemo} disabled={seeding}>
            <Boxes className="size-3.5" />
            Load Demo Data
          </Button>
        )}
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="size-2 rounded-full bg-success" />
          Live · period: {data?.range ?? range}
        </div>
      </div>

      {loading && <DashboardSkeleton />}
      {!loading && !hasData && emptyState}
      {!loading && data && hasData && (
        <>
          <KpiGrid data={data} trends={data.trends} />

          <div className="grid gap-4 lg:grid-cols-3">
            <BusinessHealthCard data={data} />
            <ProfitTrendCard data={data} />
            <AlertsPanel data={data} navigate={navigate} />
          </div>

          <ChartsRow data={data} />
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="border-border/70">
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-2.5 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border-border/70">
          <CardContent className="flex items-center gap-5 p-5">
            <Skeleton className="size-32 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/70 lg:col-span-2">
          <CardContent className="space-y-3 p-5">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-[260px] w-full rounded-lg" />
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i} className="border-border/70">
            <CardContent className="space-y-2 p-5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-64 w-full rounded-lg" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="border-border/70">
        <CardContent className="space-y-2 p-5">
          <Skeleton className="h-4 w-28" />
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-9 w-full rounded" />)}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// KPI summary cards (4-column grid with trend badges vs previous period)
// ---------------------------------------------------------------------------

function KpiGrid({ data, trends }: { data: DashboardData; trends: DashboardData['trends'] }) {
  const items = [
    {
      label: 'Total Revenue',
      icon: TrendingUp,
      value: data.kpis.revenue,
      trend: trends.revenue,
      accent: 'text-primary',
      bg: 'bg-primary/10',
    },
    {
      label: 'Net Profit & Margin',
      icon: TrendingUp,
      value: data.kpis.netProfit,
      trend: trends.netProfit,
      accent: 'text-success',
      bg: 'bg-success/10',
      sub: `${data.kpis.marginPct}% margin · COGS ${inr(data.kpis.cogs)} + expenses ${inr(data.kpis.expenses)}`,
    },
    {
      label: 'Total Expenses & COGS',
      icon: TrendingDown,
      value: data.kpis.cogs + data.kpis.expenses,
      trend: trends.expenses,
      accent: 'text-destructive',
      bg: 'bg-rose-100/70 dark:bg-rose-900/20',
      sub: `COGS ${inr(data.kpis.cogs)} · Expenses ${inr(data.kpis.expenses)}`,
    },
    {
      label: 'Pending Receivables',
      icon: Receipt,
      value: data.kpis.pendingReceivables,
      trend: null,
      accent: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-warning/10',
      sub: `Overdue ${inr(data.kpis.overdueOutstanding)} of ${inr(data.kpis.totalReceivables)} outstanding`,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((kpi) => (
        <Card key={kpi.label} className="overflow-hidden border-border/70 bg-card/95 transition-all hover:shadow-md">
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {kpi.label}
              </p>
              <div className={cn('grid size-8 place-items-center rounded-lg', kpi.bg)}>
                <kpi.icon className={cn('size-4', kpi.accent)} strokeWidth={2} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <p className="text-2xl font-semibold tracking-tight">{inr(kpi.value)}</p>
              <TrendBadge value={kpi.trend} />
            </div>
            {kpi.sub && <p className="mt-1 text-[11px] text-muted-foreground">{kpi.sub}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function TrendBadge({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs font-medium text-muted-foreground/60">—</span>;
  const up = value > 0;
  return (
    <span
      className={cn(
        'ml-auto inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium',
        up
          ? 'bg-success/10 text-success'
          : 'bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400',
      )}
    >
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {value > 0 && '+'}
      {value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}%
    </span>
  );
}

// ---------------------------------------------------------------------------
// Business Health Score — radial gauge + actionable recommendations
// ---------------------------------------------------------------------------

function BusinessHealthCard({ data }: { data: DashboardData }) {
  const { score } = data.health;
  const recs = data.recommendations;
  const colorClass =
    score >= 75
      ? 'text-success'
      : score >= 50
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-destructive';

  return (
    <Card className="border-border/70 bg-card/95">
      <CardContent className="flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:items-center sm:gap-4 sm:text-left">
        <div className="relative shrink-0">
          <HealthGauge score={score} />
          <div className="absolute -right-2 bottom-2 grid size-7 place-items-center rounded-full border border-border bg-card text-[10px] font-bold text-foreground">
            {score}/100
          </div>
        </div>
        <div className="min-w-0">
          <p className={cn('text-sm font-semibold', colorClass)}>Business Health</p>
          <ul className="mt-2 space-y-1.5 text-left">
            {recs.slice(0, 2).map((rec, i) => (
              <li key={i} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-muted-foreground">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{rec}</span>
              </li>
            ))}
            {recs.length === 0 && <li className="text-sm text-muted-foreground">Looking great — steady health.</li>}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

function HealthGauge({ score }: { score: number }) {
  const size = 120;
  const strokeWidth = 12;
  const radius = size / 2 - strokeWidth / 2 - 12;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * Math.min(Math.max(score, 0), 100)) / 100;
  const color = score >= 75 ? 'var(--color-success)' : score >= 50 ? 'var(--color-warning)' : 'var(--color-destructive)';

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Business health score: ${score} out of 100`}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        opacity={0.15}
        className="text-muted-foreground"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        className="transition-all duration-500"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="48%" textAnchor="middle" dominantBaseline="central" fontSize={size * 0.26} fontWeight={700} className="fill-foreground">
        {score}
      </text>
      <text x="50%" y="72%" textAnchor="middle" fontSize={size * 0.11} className="fill-muted-foreground">
        / 100
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Profit trend card — monthly Revenue vs Expenses vs Net Profit
// ---------------------------------------------------------------------------

function ProfitTrendCard({ data }: { data: DashboardData }) {
  const monthly = data.monthly;
  const chartMax = Math.max(
    1,
    ...monthly.map((m) => Math.max(m.revenue, m.expenses, m.netProfit, 0)),
  );
  const chartMin = Math.min(
    0,
    ...monthly.map((m) => m.netProfit),
  );
  return (
    <Card className="border-border/70 bg-card/95 lg:col-span-2">
      <CardHeader className="pb-2">
        <CardTitle className="text-[15px]">Profit trend — {data.kpis.marginPct}% margin on revenue</CardTitle>
      </CardHeader>
      <CardContent>
        {monthly.length === 0 ? (
          <div className="grid h-[260px] place-items-center text-center">
            <div>
              <BarChart3 className="mx-auto size-6 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium">No data yet</p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/70" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: undefined }} interval={0} />
              <YAxis
                tick={{ fontSize: 11, fill: undefined }}
                domain={[chartMin, chartMax]}
                ticks={chartMin < 0 ? [chartMin, 0, chartMax / 2, chartMax] : [0, chartMax / 2, chartMax]}
                tickFormatter={(value: number) => inrCompact(value)}
                width={58}
              />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--color-card)', borderColor: 'var(--color-border)' }}
                labelStyle={{ color: 'var(--color-foreground)' }}
                formatter={(value) => inr(Number(value ?? 0))}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Revenue" fill="var(--color-primary)" isAnimationActive={false} />
              <Bar dataKey="expenses" name="Expenses" fill="var(--color-destructive)" isAnimationActive={false} />
              <Bar dataKey="netProfit" name="Net profit" fill="var(--color-success)" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Alerts panel — low stock + overdue customer payments
// ---------------------------------------------------------------------------

function AlertsPanel({ data, navigate }: { data: DashboardData; navigate: ReturnType<typeof useNavigate> }) {
  const low = data.alerts.lowStock.slice(0, 5);
  const overdue = data.alerts.overdue.slice(0, 5);
  const hasLow = low.length > 0;
  const hasLate = overdue.length > 0;

  return (
    <div className="space-y-4">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
        Alerts
      </h2>

      <Card className="border-border/70 bg-card/95">
        <CardHeader className="flex-row items-center justify-between border-b border-border/70 pb-3">
          <div>
            <CardTitle className="text-[15px]">Low stock</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">Reorder before you lose a sale</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/app/inventory')}>
            Inventory <ChevronRight className="size-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="pt-3">
          {!hasLow ? (
            <div className="grid h-24 place-items-center text-center">
              <Package className="mx-auto size-5 text-muted-foreground/50" />
              <p className="mt-2 text-xs text-muted-foreground">All products well stocked</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>On hand</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {low.map((s) => (
                  <TableRow key={s.name} className="hover:bg-transparent">
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="text-right">
                      {s.stock} <span className="text-muted-foreground">/ alert at {s.min}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => navigate('/app/inventory')}>
                        Restock
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/95">
        <CardHeader className="flex-row items-center justify-between border-b border-border/70 pb-3">
          <div>
            <CardTitle className="text-[15px]">Overdue customer payments</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">Collect to keep cash flow healthy</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/app/crm')}>
            CRM <ChevronRight className="size-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="pt-3">
          {!hasLate ? (
            <div className="grid h-24 place-items-center text-center">
              <Boxes className="mx-auto size-5 text-muted-foreground/50" />
              <p className="mt-2 text-xs text-muted-foreground">On time — nothing overdue</p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {overdue.map((o) => (
                <li
                  key={o.name}
                  className="flex items-center justify-between gap-4 rounded-lg border border-border/70 bg-background/60 px-3 py-2.5 text-sm"
                >
                  <span className="font-medium">{o.name}</span>
                  <span className="flex items-center gap-2">
                    <span className="num font-semibold">{inr(o.outstanding)}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {o.daysOverdue > 0 ? `overdue ${o.daysOverdue}d` : 'recently due'}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => navigate('/app/crm')}
                  >
                    Record Payment
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Charts row — top 5 best-selling & highest-margin products
// ---------------------------------------------------------------------------

function ChartsRow({ data }: { data: DashboardData }) {
  const bestSelling = data.bestSelling;
  const highestMargin = data.highestMargin;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-border/70 bg-card/95">
        <CardHeader className="border-b border-border/70 pb-3">
          <CardTitle className="text-[15px]">Top 5 best-selling products</CardTitle>
        </CardHeader>
        <CardContent>
          <HorizontalBarChart data={bestSelling.map((d) => ({ name: d.name, value: qty(d.units) }))} />
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/95">
        <CardHeader className="border-b border-border/70 pb-3">
          <CardTitle className="text-[15px]">Top 5 highest-margin products</CardTitle>
        </CardHeader>
        <CardContent>
          <HorizontalBarChart data={highestMargin.map((d) => ({ name: d.name, value: `${d.marginPct}%` }))} />
        </CardContent>
      </Card>
    </div>
  );
}

function HorizontalBarChart({ data }: { data: Array<{ name: string; value: string }> }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={data} layout="vertical">
        <CartesianGrid strokeDasharray="3 3" className="stroke-border/70" />
        <YAxis
          dataKey="name"
          type="category"
          width={110}
          tick={{ fontSize: 11, fill: undefined }}
          className="text-muted-foreground"
        />
        <XAxis dataKey="value" type="number" tick={{ fontSize: 11, fill: undefined }} />
        <Tooltip
          contentStyle={{ backgroundColor: 'var(--color-card)', borderColor: 'var(--color-border)' }}
        />
        <Bar dataKey="value" fill="var(--color-primary)" isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
