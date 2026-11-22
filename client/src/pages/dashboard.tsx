import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownToLine,
  ArrowUpRight,
  Bot,
  Boxes,
  CircleDollarSign,
  Download,
  MoreHorizontal,
  Package,
  Receipt,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArcGauge } from '@/components/dashboard/arc-gauge';
import { AreaSparkline, BarSparkline } from '@/components/dashboard/sparkline';
import { CopilotPanel } from '@/components/dashboard/copilot-panel';
import { DashboardAiOperatorCard } from '@/components/operator/ai-operator';
import { useVoiceActions } from '@/components/voice/voice-context';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { formatDate, inr, inrCompact, pct } from '@/lib/format';
import { exportReportPdf, type ReportPayload } from '@/lib/report-export';
import { cn } from '@/lib/utils';

interface MonthlyPoint {
  month: string;
  revenue: number;
  cogs: number;
  expenses: number;
  netProfit: number;
}

interface DashboardData {
  range: string;
  periodStart: string;
  periodEnd: string;
  kpis: {
    revenue: number; cogs: number; expenses: number; netProfit: number; marginPct: number;
    pendingReceivables: number; productCount: number; lowStockCount: number;
    totalReceivables: number; overdueOutstanding: number;
  };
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
  inventoryHealth?: { stockValue: number; optimalPct: number; lowStockCount: number };
  cashFlow?: {
    paidAmount: number; pendingAmount: number; overdueAmount: number;
    paidPct: number; pendingPct: number; overduePct: number;
  };
  clients?: { active: number; repeatRate: number };
  categories?: Array<{ name: string; revenue: number; profit: number }>;
  topClients?: Array<{ id: string; name: string; revenue: number; outstanding: number; reliability: string }>;
  recentActivity?: Array<{
    id: string; reference: string; party: string; date: string;
    amount: number; type: 'sale' | 'purchase'; status: string;
  }>;
  receivablesQueue?: Array<{ id: string; client: string; outstanding: number; overdueDays: number }>;
}

const RANGES = [
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'quarter', label: 'This Quarter' },
  { value: 'year', label: 'This Year' },
] as const;

const CATEGORY_COLORS = ['#10B981', '#F59E0B', '#38BDF8', '#A78BFA', '#FB7185', '#64748B'];

export function DashboardPage() {
  const navigate = useNavigate();
  const { refreshTick } = useVoiceActions();
  const { isGuest } = useAuth();
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('month');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [clientFilter, setClientFilter] = useState('all');
  const [chartMode, setChartMode] = useState<'finance' | 'demand'>('finance');
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<NonNullable<DashboardData['recentActivity']>[number] | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<DashboardData>(`/dashboard?range=${range}`);
      setData(res);
    } catch (err) {
      toast.error('Could not load dashboard', { description: err instanceof Error ? err.message : '' });
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (refreshTick > 0) void load(); }, [refreshTick, load]);

  const hasData = Boolean(data && (data.kpis.revenue > 0 || data.recentActivity?.length));
  const clients = data?.topClients ?? [];
  const activity = useMemo(
    () => (data?.recentActivity ?? []).filter((r) => clientFilter === 'all' || r.party === clientFilter),
    [data, clientFilter],
  );
  const queue = useMemo(
    () => (data?.receivablesQueue ?? []).filter((r) => clientFilter === 'all' || r.client === clientFilter),
    [data, clientFilter],
  );

  const loadDemo = async () => {
    setSeeding(true);
    try {
      await apiFetch('/demo/data', { method: 'POST' });
      toast.success('Demo data loaded');
      await load();
    } catch (err) {
      toast.error('Could not load demo data', { description: err instanceof Error ? err.message : '' });
    } finally {
      setSeeding(false);
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Metric', 'Value'],
      ['Period', `${data.periodStart} to ${data.periodEnd}`],
      ['Revenue', data.kpis.revenue],
      ['Net Profit', data.kpis.netProfit],
      ['Stock Value', data.inventoryHealth?.stockValue ?? 0],
      ['Receivables', data.kpis.totalReceivables],
      ['Overdue', data.kpis.overdueOutstanding],
      [],
      ['Reference', 'Party', 'Date', 'Amount', 'Status'],
      ...activity.map((r) => [r.reference, r.party, r.date, r.amount, r.status]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bizpilot-dashboard.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV downloaded');
  };

  const exportPdf = async () => {
    if (!data) return;
    const report: ReportPayload = {
      type: 'sales-register',
      meta: {
        title: 'Executive Dashboard',
        businessName: 'BizPilot AI',
        gstin: null,
        currency: 'INR',
        startDate: data.periodStart,
        endDate: data.periodEnd,
        category: RANGES.find((r) => r.value === range)?.label ?? 'Month',
      },
      columns: [
        { key: 'reference', label: 'Reference' },
        { key: 'party', label: 'Party' },
        { key: 'date', label: 'Date', kind: 'date' },
        { key: 'amount', label: 'Amount (₹)', align: 'right', kind: 'money' },
        { key: 'status', label: 'Status', align: 'center' },
      ],
      rows: activity as unknown as Array<Record<string, unknown>>,
      kpis: [
        { label: 'Revenue', value: data.kpis.revenue, kind: 'money' },
        { label: 'Net Profit', value: data.kpis.netProfit, kind: 'money' },
        { label: 'Receivables', value: data.kpis.totalReceivables, kind: 'money' },
        { label: 'Overdue', value: data.kpis.overdueOutstanding, kind: 'money' },
      ],
      summary: {},
    };
    try {
      await exportReportPdf(report);
      toast.success('PDF report downloaded');
    } catch (err) {
      toast.error('Could not export PDF', { description: err instanceof Error ? err.message : '' });
    }
  };

  if (loading && !data) return <DashboardSkeleton />;

  if (!hasData || !data) {
    return (
      <div className="space-y-5">
        <PageIntro
          range={range}
          setRange={setRange}
          onExportCsv={exportCsv}
          onExportPdf={exportPdf}
          copilotOpen={copilotOpen}
          onToggleCopilot={() => setCopilotOpen((v) => !v)}
          disabled
        />
        <DashboardAiOperatorCard />
        <Card className="exec-card border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-success/10 text-success"><Receipt className="size-6" /></span>
            <h2 className="text-base font-semibold">Your dashboard is waiting</h2>
            <p className="max-w-sm text-[12.5px] text-muted-foreground">
              {isGuest
                ? 'Add your first product, client or invoice to start building your workspace.'
                : 'Add your first invoice or load a realistic 90-day demo workspace to see every widget come alive.'}
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => navigate('/app/transactions')}>Add an invoice</Button>
              {!isGuest && (
                <Button onClick={() => void loadDemo()} disabled={seeding}>
                  <Boxes className="size-4" /> {seeding ? 'Loading…' : 'Load demo data'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
    <div className="space-y-5">
      <PageIntro
        range={range}
        setRange={setRange}
        clientFilter={clientFilter}
        setClientFilter={setClientFilter}
        clients={clients.map((c) => c.name)}
        onExportCsv={exportCsv}
        onExportPdf={exportPdf}
        copilotOpen={copilotOpen}
        onToggleCopilot={() => setCopilotOpen((v) => !v)}
      />

      <DashboardAiOperatorCard />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={cn('space-y-4', copilotOpen ? 'lg:col-span-9' : 'lg:col-span-12')}>
          {/* KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiProfit data={data} />
            <KpiInventory data={data} />
            <KpiCashFlow data={data} />
            <KpiClients data={data} />
          </div>

          {/* Analytics row */}
          <div className="grid gap-4 lg:grid-cols-5">
            <AnalyticsChart data={data} mode={chartMode} setMode={setChartMode} className="lg:col-span-3" />
            <CategoryClients data={data} className="lg:col-span-2" />
          </div>

          {/* Operations row */}
          <div className="grid gap-4 xl:grid-cols-2">
            <RecentActivity
              rows={activity}
              selected={selected}
              onToggle={(id) => setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])}
              onToggleAll={() => setSelected((prev) => prev.length === activity.length ? [] : activity.map((r) => r.id))}
              onView={setDetail}
              onShare={(row) => {
                const link = `${window.location.origin}/app/transactions?tx=${row.id}`;
                void navigator.clipboard?.writeText(link).then(
                  () => toast.success('Invoice link copied', { description: row.reference }),
                  () => toast.info('Open Transactions to send this invoice', { description: row.reference }),
                );
              }}
              onRestock={(row) => {
                toast.info('Open Inventory to adjust stock', { description: `${row.reference} · ${row.party}` });
                navigate('/app/inventory');
              }}
              onViewAll={() => navigate('/app/transactions')}
            />
            <ReceivablesQueue
              rows={queue}
              onReminder={(name) => navigate(`/app/automations?flow=reminders&client=${encodeURIComponent(name)}`)}
            />
          </div>
        </div>

        {copilotOpen && (
          <div className="lg:col-span-3">
            <div className="lg:sticky lg:top-20">
              <CopilotPanel onClose={() => setCopilotOpen(false)} />
            </div>
          </div>
        )}
      </div>
    </div>

    <Dialog open={Boolean(detail)} onOpenChange={(open) => { if (!open) setDetail(null); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{detail?.reference}</DialogTitle>
          <DialogDescription>{detail?.type === 'sale' ? 'Sales invoice' : 'Purchase bill'} details</DialogDescription>
        </DialogHeader>
        {detail && (
          <div className="space-y-2 text-[12px]">
            <div className="flex justify-between"><span className="text-muted-foreground">Party</span><span className="font-medium">{detail.party}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{formatDate(detail.date)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="num font-semibold">{inr(detail.amount)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="capitalize">{detail.status}</span></div>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------

function PageIntro({
  range, setRange, clientFilter, setClientFilter, clients, onExportCsv, onExportPdf,
  onToggleCopilot, disabled,
}: {
  range: string;
  setRange: (r: (typeof RANGES)[number]['value']) => void;
  clientFilter?: string;
  setClientFilter?: (v: string) => void;
  clients?: string[];
  onExportCsv: () => void;
  onExportPdf: () => void;
  copilotOpen?: boolean;
  onToggleCopilot?: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-success">Executive overview</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">Your business, at a glance.</h1>
          <p className="mt-1 text-[12.5px] text-muted-foreground">Live profit, cash flow, inventory and client health in one view.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-border bg-card p-1">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setRange(r.value)}
                className={cn(
                  'rounded-full px-2.5 py-1.5 text-[11.5px] font-medium transition-colors',
                  range === r.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          {setClientFilter && (
            <Select value={clientFilter} onValueChange={setClientFilter}>
              <SelectTrigger className="h-9 w-[150px] rounded-full text-[12px]"><SelectValue placeholder="All clients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All clients</SelectItem>
                {(clients ?? []).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" size="sm" className="rounded-full" onClick={onExportCsv} disabled={disabled}>
            <Download className="size-3.5" /> Export CSV
          </Button>
          <Button size="sm" className="rounded-full" onClick={onExportPdf} disabled={disabled}>
            <ArrowDownToLine className="size-3.5" /> Download PDF Report
          </Button>
          {onToggleCopilot && (
            <Button variant="ghost" size="icon" className="size-9 rounded-full" onClick={onToggleCopilot} aria-label="Toggle copilot">
              <Bot className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiProfit({ data }: { data: DashboardData }) {
  const trend = data.trends.revenue ?? 12;
  return (
    <Card className="exec-card overflow-hidden p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Net Profit</p>
          <p className="num mt-1.5 text-2xl font-bold tracking-tight">{inr(data.kpis.netProfit)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Revenue {inr(data.kpis.revenue)}</p>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-success/10 text-success"><TrendingUp className="size-4" /></span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className={cn('rounded-full px-2 py-0.5 text-[10.5px] font-semibold', trend >= 0 ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
          {trend >= 0 ? '+' : ''}{trend.toFixed(1)}% vs last month
        </span>
      </div>
      <AreaSparkline data={monthlyValues(data, 'revenue')} />
    </Card>
  );
}

function KpiInventory({ data }: { data: DashboardData }) {
  const h = data.inventoryHealth;
  return (
    <Card className="exec-card overflow-hidden p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Inventory Health</p>
          <p className="num mt-1.5 text-2xl font-bold tracking-tight">{inr(h?.stockValue ?? 0)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Total stock value</p>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-warning/10 text-warning"><Package className="size-4" /></span>
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <ArcGauge
          size={126}
          segments={[{ value: h?.optimalPct ?? 0, color: '#F59E0B' }, { value: 100 - (h?.optimalPct ?? 0), color: 'rgba(148,163,184,.16)' }]}
          centerLabel={`${Math.round(h?.optimalPct ?? 0)}%`}
          centerSub="optimal stock"
        />
        <div className="pb-3 text-right">
          <p className="num text-lg font-semibold text-warning">{h?.lowStockCount ?? 0}</p>
          <p className="text-[10.5px] text-muted-foreground">low-stock items</p>
        </div>
      </div>
    </Card>
  );
}

function KpiCashFlow({ data }: { data: DashboardData }) {
  const c = data.cashFlow;
  return (
    <Card className="exec-card overflow-hidden p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Invoices & Cash Flow</p>
          <p className="num mt-1.5 text-2xl font-bold tracking-tight">{inr((c?.paidAmount ?? 0) + (c?.pendingAmount ?? 0) + (c?.overdueAmount ?? 0))}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Total invoiced</p>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-info/10 text-info"><CircleDollarSign className="size-4" /></span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-1">
        <ArcGauge
          size={116}
          segments={[
            { value: c?.paidPct ?? 0, color: '#10B981' },
            { value: c?.pendingPct ?? 0, color: '#F59E0B' },
            { value: c?.overduePct ?? 0, color: '#EF4444' },
          ]}
          centerLabel={`${Math.round(c?.paidPct ?? 0)}%`}
          centerSub="collected"
        />
        <div className="space-y-1 pb-2 text-[9.5px]">
          <LegendRow color="#10B981" label="Paid" value={c?.paidAmount ?? 0} />
          <LegendRow color="#F59E0B" label="Pending" value={c?.pendingAmount ?? 0} />
          <LegendRow color="#EF4444" label="Overdue" value={c?.overdueAmount ?? 0} />
        </div>
      </div>
    </Card>
  );
}

function KpiClients({ data }: { data: DashboardData }) {
  return (
    <Card className="exec-card overflow-hidden p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Active Clients</p>
          <p className="num mt-1.5 text-2xl font-bold tracking-tight">{data.clients?.active ?? 0}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{pct(data.clients?.repeatRate ?? 0)} repeat purchase rate</p>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><Users className="size-4" /></span>
      </div>
      <BarSparkline data={monthlyValues(data, 'netProfit')} color="var(--color-primary)" />
    </Card>
  );
}

function LegendRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap">
      <span className="size-2 rounded-full" style={{ background: color }} />
      <span className="text-muted-foreground">{label}</span>
      <span className="num font-semibold">{inrCompact(value)}</span>
    </div>
  );
}

function monthlyValues(data: DashboardData, key: keyof MonthlyPoint): number[] {
  return (data.monthly ?? []).map((m) => Number(m[key] ?? 0));
}

function AnalyticsChart({
  data, mode, setMode, className,
}: {
  data: DashboardData;
  mode: 'finance' | 'demand';
  setMode: (m: 'finance' | 'demand') => void;
  className?: string;
}) {
  const chartData = (data.monthly ?? []).map((m) => {
    const key = new Date(`${m.month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' });
    const demand = (data.bestSelling ?? []).reduce((a, p) => a + p.units, 0) + m.netProfit / 1000;
    return {
      month: key,
      revenue: m.revenue,
      expenses: m.expenses,
      netProfit: m.netProfit,
      demand: Math.round(demand),
      stock: (data.alerts.lowStock ?? []).length * 10 + 60,
    };
  });

  return (
    <Card className={cn('exec-card', className)}>
      <CardHeader className="flex-row items-center justify-between gap-3 pb-2">
        <div>
          <CardTitle className="text-[14px]">Demand & Supply</CardTitle>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {mode === 'finance' ? 'Revenue, expenses and profit over time' : 'Product demand vs. available stock'}
          </p>
        </div>
        <div className="flex rounded-full border border-border bg-muted/30 p-0.5">
          <button
            type="button"
            onClick={() => setMode('finance')}
            className={cn('rounded-full px-2.5 py-1 text-[10.5px] font-medium', mode === 'finance' ? 'bg-card shadow-sm' : 'text-muted-foreground')}
          >
            Revenue vs. Expenses
          </button>
          <button
            type="button"
            onClick={() => setMode('demand')}
            className={cn('rounded-full px-2.5 py-1 text-[10.5px] font-medium', mode === 'demand' ? 'bg-card shadow-sm' : 'text-muted-foreground')}
          >
            Demand vs. Stock
          </button>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          {mode === 'finance' ? (
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v: number) => inrCompact(v)} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#10B981" fill="url(#revGrad)" strokeWidth={2} isAnimationActive={false} />
              <Line type="monotone" dataKey="expenses" name="Expenses + Overhead" stroke="#F59E0B" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#38BDF8" strokeWidth={2} dot={false} isAnimationActive={false} />
            </AreaChart>
          ) : (
            <LineChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="demand" name="Product Demand" stroke="#10B981" strokeWidth={2} isAnimationActive={false} />
              <Line type="monotone" dataKey="stock" name="Available Stock" stroke="#F59E0B" strokeWidth={2} isAnimationActive={false} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function CategoryClients({ data, className }: { data: DashboardData; className?: string }) {
  const categories = data.categories ?? [];
  const top = data.topClients ?? [];
  const donut = categories.length
    ? categories
    : [{ name: 'Sales', revenue: data.kpis.revenue, profit: data.kpis.netProfit }];

  return (
    <Card className={cn('exec-card', className)}>
      <CardHeader className="pb-1">
        <CardTitle className="text-[14px]">Category & Top Clients</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <ResponsiveContainer width="55%" height={150}>
            <PieChart>
              <Pie data={donut} dataKey="revenue" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={3} stroke="none" isAnimationActive={false}>
                {donut.map((_, i) => <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex-1 space-y-1.5">
            {donut.slice(0, 5).map((c, i) => (
              <div key={c.name} className="flex items-center gap-1.5 text-[10.5px]">
                <span className="size-2 shrink-0 rounded-full" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{c.name}</span>
                <span className="num font-semibold">{inrCompact(c.revenue)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-border pt-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Top clients</p>
          <div className="space-y-2">
            {top.slice(0, 4).map((c) => (
              <div key={c.id} className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-[9px] font-bold text-primary">
                  {c.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium">{c.name}</p>
                  <p className="text-[10px] text-muted-foreground">{c.reliability}</p>
                </div>
                <span className="num text-[11.5px] font-semibold">{inrCompact(c.revenue)}</span>
              </div>
            ))}
            {!top.length && <p className="py-4 text-center text-[11px] text-muted-foreground">No client sales yet.</p>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type ActivityRow = NonNullable<DashboardData['recentActivity']>[number];

function RecentActivity({
  rows, selected, onToggle, onToggleAll, onView, onShare, onRestock, onViewAll,
}: {
  rows: ActivityRow[];
  selected: string[];
  onToggle: (id: string) => void;
  onToggleAll: () => void;
  onView: (row: ActivityRow) => void;
  onShare: (row: ActivityRow) => void;
  onRestock: (row: ActivityRow) => void;
  onViewAll: () => void;
}) {
  const allSelected = rows.length > 0 && selected.length === rows.length;
  return (
    <Card className="exec-card overflow-hidden">
      <CardHeader className="flex-row items-center justify-between border-b border-border pb-3">
        <div>
          <CardTitle className="text-[14px]">Recent Stock & Order Activity</CardTitle>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Latest invoices and purchase bills</p>
        </div>
        <Button variant="ghost" size="sm" className="text-[11px]" onClick={onViewAll}>
          View all <ArrowUpRight className="size-3.5" />
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"><input type="checkbox" checked={allSelected} onChange={onToggleAll} aria-label="Select all" /></TableHead>
                <TableHead>Product / Client</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <input type="checkbox" checked={selected.includes(r.id)} onChange={() => onToggle(r.id)} aria-label={`Select ${r.reference}`} />
                  </TableCell>
                  <TableCell>
                    <p className="text-[12px] font-medium">{r.party}</p>
                    <p className="font-mono text-[10.5px] text-muted-foreground">{r.reference}</p>
                  </TableCell>
                  <TableCell className="text-[11px] text-muted-foreground">{formatDate(r.date)}</TableCell>
                  <TableCell className="num text-right text-[12px] font-semibold">{inr(r.amount)}</TableCell>
                  <TableCell>
                    <span className={cn(
                      'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                      r.status === 'paid' ? 'bg-success/10 text-success'
                        : r.status === 'overdue' ? 'bg-destructive/10 text-destructive'
                          : 'bg-warning/10 text-warning',
                    )}>
                      {r.status === 'paid' ? 'Complete' : r.status === 'overdue' ? 'Overdue' : 'Pending'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-7 rounded-full"><MoreHorizontal className="size-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => onView(r)}>View details</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onShare(r)}>Send invoice</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onRestock(r)}>Restock</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow><TableCell colSpan={6} className="py-8 text-center text-[12px] text-muted-foreground">No recent activity.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function ReceivablesQueue({
  rows, onReminder,
}: {
  rows: NonNullable<DashboardData['receivablesQueue']>;
  onReminder: (client: string) => void;
}) {
  return (
    <Card className="exec-card overflow-hidden">
      <CardHeader className="flex-row items-center justify-between border-b border-border pb-3">
        <div>
          <CardTitle className="text-[14px]">Client Receivables & Follow-Up</CardTitle>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Outstanding balances that need a nudge</p>
        </div>
        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10.5px] font-semibold text-destructive">{rows.length} due</span>
      </CardHeader>
      <CardContent className="space-y-2 p-4">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-warning/10 text-[10px] font-bold text-warning">
              {r.client.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium">{r.client}</p>
              <p className="num text-[11px] text-muted-foreground">{inr(r.outstanding)} · {r.overdueDays}d overdue</p>
            </div>
            <Button size="sm" variant="outline" className="shrink-0 rounded-full text-[11px]" onClick={() => onReminder(r.client)}>
              <Sparkles className="size-3" /> AI Reminder
            </Button>
          </div>
        ))}
        {!rows.length && (
          <div className="py-8 text-center text-[12px] text-muted-foreground">Everyone is paid up. Nice work.</div>
        )}
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-2xl" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
