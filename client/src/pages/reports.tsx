import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowDownToLine,
  BarChart3,
  CalendarRange,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  Package,
  RefreshCw,
  ScrollText,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/layout/page-header';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { formatDate, inr, inrCompact, pct, qty } from '@/lib/format';
import {
  computeReportTotals,
  exportReportExcel,
  exportReportPdf,
  formatReportCell,
  type ReportColumn,
  type ReportKpi,
  type ReportPayload,
  type ReportType,
} from '@/lib/report-export';
import { cn } from '@/lib/utils';

interface ReportDefinition {
  type: ReportType;
  title: string;
  description: string;
  icon: LucideIcon;
  tone: string;
}

const REPORTS: ReportDefinition[] = [
  {
    type: 'profit-loss',
    title: 'Profit & Loss Statement',
    description: 'Revenue, COGS, operating expenses and net profit for any period.',
    icon: TrendingUp,
    tone: 'bg-success/10 text-success',
  },
  {
    type: 'sales-register',
    title: 'Sales Register',
    description: 'Every invoice with customer, GST, collection status and balance.',
    icon: ScrollText,
    tone: 'bg-info/10 text-info',
  },
  {
    type: 'inventory-valuation',
    title: 'Inventory Valuation',
    description: 'Stock at weighted-average cost, retail value, movement and dead stock.',
    icon: Package,
    tone: 'bg-warning/10 text-warning',
  },
  {
    type: 'aging',
    title: 'Receivables & Payables Aging',
    description: 'Who owes you money, who you owe, and exactly how long it is overdue.',
    icon: Users,
    tone: 'bg-destructive/10 text-destructive',
  },
];

const EXPENSE_CATEGORIES = [
  { value: 'transport', label: 'Transportation' },
  { value: 'freight', label: 'Freight' },
  { value: 'rent', label: 'Rent' },
  { value: 'electricity', label: 'Electricity' },
  { value: 'salary', label: 'Wages / Salary' },
  { value: 'packaging', label: 'Packaging' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'raw_material', label: 'Raw Material' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'misc', label: 'Miscellaneous' },
  { value: 'other', label: 'Other' },
];

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'partial', label: 'Partially paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'cancelled', label: 'Cancelled' },
];

const PARTY_OPTIONS = [
  { value: 'customer', label: 'Customers · receivables' },
  { value: 'supplier', label: 'Suppliers · payables' },
];

const PREVIEW_LIMIT = 300;

interface SavedReportView {
  id: string;
  name: string;
  type: ReportType;
  start: string;
  end: string;
  category: string;
  compareMode: 'previous' | 'last_year' | 'none';
}

const SAVED_VIEWS_KEY = 'bizpilot:report-views';

function loadSavedViews(): SavedReportView[] {
  try {
    const raw = localStorage.getItem(SAVED_VIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

function persistSavedViews(views: SavedReportView[]) {
  localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(views.slice(0, 12)));
}

export function ReportsPage() {
  const { activeBusinessId } = useAuth();
  const [type, setType] = useState<ReportType>('profit-loss');
  const [range, setRange] = useState(() => ({ start: fiscalYearStart(), end: today() }));
  const [category, setCategory] = useState('');
  const [rowFilter, setRowFilter] = useState('');
  const [compareMode, setCompareMode] = useState<'previous' | 'last_year' | 'none'>('none');
  const [savedViews, setSavedViews] = useState<SavedReportView[]>(() => loadSavedViews());
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null);
  const [productCategories, setProductCategories] = useState<string[]>([]);
  const requestSeq = useRef(0);

  const load = useCallback(async () => {
    const requestId = requestSeq.current + 1;
    requestSeq.current = requestId;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        type,
        start_date: range.start,
        end_date: range.end,
        compare: compareMode,
      });
      if (category) params.set('category', category);
      const data = await apiFetch<ReportPayload>(`/reports?${params.toString()}`);
      if (requestSeq.current === requestId) setReport(data);
    } catch (err) {
      if (requestSeq.current === requestId) {
        setReport(null);
        setError(err instanceof Error ? err.message : 'Could not load this report.');
      }
    } finally {
      if (requestSeq.current === requestId) setLoading(false);
    }
  }, [type, range.start, range.end, category, compareMode]);

  useEffect(() => {
    if (!activeBusinessId) return;
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [load, activeBusinessId]);

  useEffect(() => {
    if (!activeBusinessId) return;
    void apiFetch<{ data: Array<{ category: string | null }> }>('/products?stockStatus=all')
      .then((response) => {
        const categories = [
          ...new Set(
            (response.data ?? [])
              .map((product) => product.category)
              .filter((value): value is string => Boolean(value && value.trim())),
          ),
        ].sort((a, b) => a.localeCompare(b));
        setProductCategories(categories);
      })
      .catch(() => setProductCategories([]));
  }, [activeBusinessId]);

  const categoryOptions = useMemo(() => {
    if (type === 'profit-loss') return EXPENSE_CATEGORIES;
    if (type === 'sales-register') return STATUS_OPTIONS;
    if (type === 'inventory-valuation') {
      return productCategories.map((value) => ({ value, label: value }));
    }
    return PARTY_OPTIONS;
  }, [type, productCategories]);

  const selectReport = (next: ReportType) => {
    setType(next);
    setCategory('');
    setRowFilter('');
  };

  const saveCurrentView = () => {
    const name = window.prompt('Name this report view', `${REPORTS.find((r) => r.type === type)?.title ?? 'Report'} - ${range.start}`);
    if (!name?.trim()) return;
    const view: SavedReportView = { id: `${Date.now()}`, name: name.trim().slice(0, 60), type, start: range.start, end: range.end, category, compareMode };
    const next = [view, ...savedViews.filter((v) => v.name !== view.name)].slice(0, 12);
    setSavedViews(next);
    persistSavedViews(next);
    toast.success('Report view saved');
  };

  const applySavedView = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (!view) return;
    setType(view.type);
    setRange({ start: view.start, end: view.end });
    setCategory(view.category);
    setCompareMode(view.compareMode);
    setRowFilter('');
  };

  const deleteSavedView = (id: string) => {
    const next = savedViews.filter((v) => v.id !== id);
    setSavedViews(next);
    persistSavedViews(next);
  };

  const runExport = async (format: 'excel' | 'pdf') => {
    if (!report) return;
    setExporting(format);
    try {
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
      toast.success(`${format === 'excel' ? 'Excel' : 'PDF'} export downloaded`);
    } catch (err) {
      toast.error(`Could not export ${format === 'excel' ? 'Excel' : 'PDF'}`, {
        description: err instanceof Error ? err.message : 'Unexpected export error.',
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Reports & Export Center"
        title="Reports & Graphs"
        description="Board-ready statements from your live books. Preview every number, see graphs, and understand what each report means before you download it."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-success/20 bg-success/5 px-3 py-1 text-[11.5px] font-medium text-success">
            <span className="size-1.5 rounded-full bg-success" /> Live preview · scoped to your business
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {REPORTS.map((definition) => {
          const Icon = definition.icon;
          const selected = definition.type === type;
          return (
            <button
              key={definition.type}
              type="button"
              onClick={() => selectReport(definition.type)}
              className={cn(
                'rounded-xl border bg-card p-4 text-left shadow-sm transition-all',
                selected
                  ? 'border-primary/50 ring-1 ring-primary/30'
                  : 'border-border/70 hover:border-primary/30 hover:shadow-md',
              )}
              aria-pressed={selected}
            >
              <div className={cn('grid size-9 place-items-center rounded-lg', definition.tone)}>
                <Icon className="size-4" />
              </div>
              <p className="mt-3 text-[13.5px] font-semibold leading-tight">{definition.title}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                {definition.description}
              </p>
            </button>
          );
        })}
      </div>

      <Card className="border-border/70">
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 md:grid-cols-[auto_1fr_1fr_auto_auto] md:items-end">
            <div className="space-y-1.5">
              <Label className="text-[12px]">Report</Label>
              <Select value={type} onValueChange={(value) => selectReport(value as ReportType)}>
                <SelectTrigger className="w-full md:w-[230px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORTS.map((definition) => (
                    <SelectItem key={definition.type} value={definition.type}>
                      {definition.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-start" className="text-[12px]">From</Label>
              <Input
                id="report-start"
                type="date"
                value={range.start}
                max={range.end}
                onChange={(event) => setRange((current) => ({ ...current, start: event.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-end" className="text-[12px]">To</Label>
              <Input
                id="report-end"
                type="date"
                value={range.end}
                min={range.start}
                onChange={(event) => setRange((current) => ({ ...current, end: event.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">
                {type === 'profit-loss'
                  ? 'Expense category'
                  : type === 'sales-register'
                    ? 'Payment status'
                    : type === 'inventory-valuation'
                      ? 'Product category'
                      : 'Party type'}
              </Label>
              <Select
                value={category || 'all'}
                onValueChange={(value) => setCategory(value === 'all' ? '' : value)}
              >
                <SelectTrigger className="w-full md:w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  {categoryOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">Compare</Label>
              <Select value={compareMode} onValueChange={(v) => setCompareMode(v as 'previous' | 'last_year' | 'none')}>
                <SelectTrigger className="w-full md:w-[170px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="previous">Previous period</SelectItem>
                  <SelectItem value="last_year">Same period last year</SelectItem>
                  <SelectItem value="none">No comparison</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <CalendarRange className="mr-1 size-3.5 text-muted-foreground" />
            {DATE_PRESETS.map((preset) => {
              const [start, end] = preset.range();
              const active = range.start === start && range.end === end;
              return (
                <Button
                  key={preset.label}
                  type="button"
                  size="sm"
                  variant={active ? 'secondary' : 'ghost'}
                  className="h-7 rounded-full px-2.5 text-[11.5px]"
                  onClick={() => setRange({ start, end })}
                >
                  {preset.label}
                </Button>
              );
            })}
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <Select value="" onValueChange={(v) => { if (v) applySavedView(v); }}>
                <SelectTrigger className="h-7 w-[150px] text-[11.5px]">
                  <SelectValue placeholder="Saved views" />
                </SelectTrigger>
                <SelectContent>
                  {savedViews.length === 0 ? (
                    <SelectItem value="__none" disabled>No saved views</SelectItem>
                  ) : savedViews.map((v) => (
                    <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" size="sm" variant="ghost" className="h-7 px-2.5 text-[11.5px]" onClick={saveCurrentView}>Save view</Button>
              {savedViews.length > 0 && (
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2.5 text-[11.5px] text-muted-foreground" onClick={() => { const id = savedViews[0]?.id; if (id && window.confirm(`Delete saved view "${savedViews[0].name}"?`)) deleteSavedView(id); }}>Delete latest</Button>
              )}
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                {loading ? (<><Loader2 className="size-3 animate-spin" /> Refreshing…</>) : (<><span className="size-1.5 rounded-full bg-success" /> Up to date</>)}
              </span>
            </div>
          </div>

          <p className="text-[11.5px] text-muted-foreground">
            Period: {formatDate(range.start)} – {formatDate(range.end)}
            {range.start === fiscalYearStart() && range.end === today()
              ? ' · Financial year to date'
              : range.start === '2000-01-01'
                ? ' · All time'
                : ' · Custom range'}
          </p>
        </CardContent>
      </Card>

      <Card className="border-border/70">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-[15px]">{report?.meta.title ?? 'Report preview'}</CardTitle>
            <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
              {report
                ? `${report.meta.businessName}${report.meta.gstin ? ` · GSTIN ${report.meta.gstin}` : ''} · ${formatDate(report.meta.startDate)} – ${formatDate(report.meta.endDate)}${report.comparison ? ` · Compared to ${report.comparison.mode === 'last_year' ? 'last year' : 'previous period'}` : ''}`
                : 'Choose a report and period above.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void load()}
              disabled={loading}
            >
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} /> Preview
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void runExport('excel')}
              disabled={!report || Boolean(exporting) || loading}
            >
              {exporting === 'excel' ? <Loader2 className="size-3.5 animate-spin" /> : <FileSpreadsheet className="size-3.5" />}
              Excel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void runExport('pdf')}
              disabled={!report || Boolean(exporting) || loading}
            >
              {exporting === 'pdf' ? <Loader2 className="size-3.5 animate-spin" /> : <FileText className="size-3.5" />}
              PDF
              <ArrowDownToLine className="size-3.5" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {error && (
            <div className="flex items-start gap-3 border-b border-destructive/20 bg-destructive/5 p-4 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div>
                <p className="font-medium text-destructive">Report could not be generated</p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">{error}</p>
              </div>
            </div>
          )}

          {report && report.kpis.length > 0 && (
            <div className="grid gap-2 border-b border-border/70 p-3 sm:grid-cols-2 xl:grid-cols-4">
              {report.kpis.map((kpi) => {
                const prev = report.comparison?.kpis?.find((k) => k.label === kpi.label);
                return <KpiTile key={kpi.label} kpi={kpi} previous={prev} comparison={report.comparison} />;
              })}
            </div>
          )}

          {report && report.rows.length > 0 && (
            <ReportVisuals
              report={report}
              onDrilldown={(filter) => {
                if (filter.kind === 'category') { setCategory(filter.value); setRowFilter(''); }
                else if (filter.kind === 'row') { setRowFilter(filter.value); }
                else if (filter.kind === 'clear') { setRowFilter(''); }
              }}
            />
          )}

          {loading && !report ? (
            <PreviewSkeleton />
          ) : report ? (
            <ReportTable
              report={report}
              rowFilter={rowFilter}
              onClearRowFilter={() => setRowFilter('')}
              onReset={() => { setCategory(''); setRowFilter(''); setRange({ start: fiscalYearStart(), end: today() }); }}
            />
          ) : (
            !error && (
              <div className="grid min-h-[260px] place-items-center p-6 text-center">
                <div>
                  <BarChart3 className="mx-auto size-7 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium">No report selected</p>
                  <p className="mt-1 text-[12px] text-muted-foreground">Pick a report card above to preview it.</p>
                </div>
              </div>
            )
          )}
        </CardContent>
      </Card>

      <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">
        Amounts are in Indian Rupees and net of GST unless a GST column is shown. Exports contain the
        complete result set; the on-screen preview stops at {PREVIEW_LIMIT} rows for speed.
      </p>
    </div>
  );
}

const CHART_COLORS = ['var(--color-chart-1)', 'var(--color-chart-2)', 'var(--color-chart-3)', 'var(--color-chart-4)', 'var(--color-chart-5)', 'var(--color-warning)'];

type Drilldown = { kind: 'category' | 'row' | 'clear'; value: string };

function buildReportWarnings(report: ReportPayload): string[] {
  const warnings: string[] = [];
  if (report.type === 'profit-loss') {
    const s = report.summary as Record<string, number>;
    if (Number(s.revenue ?? 0) === 0) warnings.push('Revenue is zero for this period; verify invoice dates and status filters.');
    if (Number(s.cogs ?? 0) === 0 && Number(s.revenue ?? 0) > 0) warnings.push('COGS is zero while revenue exists; check product costs or invoice item mappings.');
    if (Number(s.netProfit ?? 0) < 0) warnings.push('Net profit is negative; review expenses, pricing, and COGS.');
  }
  if (report.type === 'sales-register') {
    const overdue = report.rows.filter((r) => String(r.status) === 'overdue').length;
    const outstanding = Number((report.summary as any).outstanding ?? 0);
    if (overdue > 0) warnings.push(`${overdue} overdue invoice(s) detected. Prioritize collection follow-up.`);
    if (outstanding > 0) warnings.push(`Outstanding balance is ${inr(outstanding)}; monitor cash collection.`);
  }
  if (report.type === 'inventory-valuation') {
    const dead = report.rows.filter((r) => String(r.status) === 'Dead Stock').length;
    const low = report.rows.filter((r) => String(r.status) === 'Low Stock').length;
    if (dead > 0) warnings.push(`${dead} dead-stock item(s) found. Consider discounting, bundling, or write-off review.`);
    if (low > 0) warnings.push(`${low} low-stock item(s) found. Review reorder levels to avoid stockouts.`);
  }
  if (report.type === 'aging') {
    const overdue = Number((report.summary as any).overdue ?? 0);
    const over90 = report.rows.reduce((a, r) => a + Number(r.days_90_plus ?? 0), 0);
    if (over90 > 0) warnings.push(`90+ day exposure is ${inr(over90)}. Escalate collection/payment actions.`);
    if (overdue > 0) warnings.push(`Total overdue exposure is ${inr(overdue)} across aging buckets.`);
  }
  return warnings;
}

function ReportVisuals({ report, onDrilldown }: { report: ReportPayload; onDrilldown: (d: Drilldown) => void }) {
  const warnings = buildReportWarnings(report);
  return (
    <div className="space-y-3 border-b border-border/70 p-3">
      {warnings.length > 0 && (
        <div className="rounded-xl border border-warning/30 bg-warning/5 p-3">
          <p className="text-[12px] font-semibold text-warning">Data Quality & Risk Signals</p>
          <ul className="mt-1.5 space-y-1 text-[11.5px] text-muted-foreground">
            {warnings.map((w, i) => <li key={i} className="flex gap-2"><span className="mt-1 size-1.5 shrink-0 rounded-full bg-warning" />{w}</li>)}
          </ul>
        </div>
      )}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <ReportChart report={report} onDrilldown={onDrilldown} />
        <ReportExplanation report={report} />
      </div>
      {report.trend && report.trend.length > 0 && <ReportTrendChart report={report} />}
    </div>
  );
}

function ReportChart({ report, onDrilldown }: { report: ReportPayload; onDrilldown: (d: Drilldown) => void }) {
  const tooltipStyle = {
    background: 'var(--color-card)',
    border: '1px solid var(--color-border)',
    borderRadius: 12,
    fontSize: 12,
  };

  if (report.type === 'profit-loss') {
    const s = report.summary as Record<string, number>;
    const data = [
      { name: 'Revenue', value: Number(s.revenue ?? 0), fill: 'var(--color-chart-1)' },
      { name: 'COGS', value: Number(s.cogs ?? 0), fill: 'var(--color-warning)' },
      { name: 'Gross Profit', value: Number(s.grossProfit ?? 0), fill: 'var(--color-chart-2)' },
      { name: 'OpEx', value: Number(s.operatingExpenses ?? 0), fill: 'var(--color-destructive)' },
      { name: 'Net Profit', value: Number(s.netProfit ?? 0), fill: Number(s.netProfit ?? 0) >= 0 ? 'var(--color-chart-3)' : 'var(--color-destructive)' },
    ];
    const expenses = report.rows
      .filter((r) => {
        const label = String(r.label ?? '');
        return label.endsWith('expense') && label !== 'Total Operating Expenses' && label !== 'Other operating expenses';
      })
      .map((r) => ({ name: String(r.label).replace(/ expense$/, ''), value: Math.abs(Number(r.amount ?? 0)) }))
      .filter((r) => r.value > 0);
    return (
      <div className="rounded-xl border border-border/70 bg-card p-4">
        <p className="text-[13px] font-semibold">Profit & Loss Overview</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">Key P&amp;L numbers for the selected period. Net Profit can be negative.</p>
        <div className="mt-3 h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v: number) => inrCompact(v)} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={tooltipStyle} />
              <Bar dataKey="value" name="Amount" radius={[6, 6, 0, 0]} animationDuration={700} animationEasing="ease-out">
                {data.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {expenses.length > 0 && (
          <div className="mt-3 border-t border-border/60 pt-3">
            <p className="text-[12px] font-medium">Expense Breakdown</p>
            <div className="mt-2 h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenses}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={2}
                    stroke="none"
                    animationDuration={700} animationEasing="ease-out"
                    onClick={(d) => {
                      const label = String((d as any)?.name ?? '');
                      const match = EXPENSE_CATEGORIES.find((c) => c.label.toLowerCase() === label.toLowerCase());
                      if (match) onDrilldown({ kind: 'category', value: match.value });
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    {expenses.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (report.type === 'sales-register') {
    const statusCounts = new Map<string, { status: string; count: number; total: number }>();
    for (const row of report.rows) {
      const status = String(row.status ?? 'unknown');
      const cur = statusCounts.get(status) ?? { status, count: 0, total: 0 };
      cur.count += 1;
      cur.total += Number(row.total ?? 0);
      statusCounts.set(status, cur);
    }
    const statusData = [...statusCounts.values()].map((s) => ({ raw: s.status, name: s.status.replace(/\b\w/g, (c) => c.toUpperCase()), count: s.count, total: s.total }));
    const s = report.summary as Record<string, number>;
    const collectionData = [
      { name: 'Collected', value: Number(s.totalCollected ?? 0), fill: 'var(--color-chart-3)' },
      { name: 'Outstanding', value: Number(s.outstanding ?? 0), fill: 'var(--color-warning)' },
    ];
    return (
      <div className="rounded-xl border border-border/70 bg-card p-4">
        <p className="text-[13px] font-semibold">Sales & Collection Overview</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">Invoice status distribution and how much has been collected vs pending.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div>
            <p className="mb-1 text-[11px] font-medium text-muted-foreground">Invoices by status</p>
            <div className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                  dataKey="count"
                  name="Invoices"
                  fill="var(--color-chart-2)"
                  radius={[6, 6, 0, 0]}
                  animationDuration={700} animationEasing="ease-out"
                  style={{ cursor: 'pointer' }}
                  onClick={(d: any) => { if (d?.raw) onDrilldown({ kind: 'category', value: String(d.raw) }); }}
                />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium text-muted-foreground">Collection split</p>
            <div className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={collectionData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={80} paddingAngle={2} stroke="none" animationDuration={700} animationEasing="ease-out">
                    {collectionData.map((d) => <Cell key={d.name} fill={d.fill} />)}
                  </Pie>
                  <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (report.type === 'inventory-valuation') {
    const topStock = [...report.rows]
      .sort((a, b) => Number(b.stock_value ?? 0) - Number(a.stock_value ?? 0))
      .slice(0, 8)
      .map((r) => ({ name: String(r.name ?? '').slice(0, 18), value: Number(r.stock_value ?? 0) }));
    const statusMap = new Map<string, number>();
    for (const row of report.rows) {
      const status = String(row.status ?? 'Unknown');
      statusMap.set(status, (statusMap.get(status) ?? 0) + 1);
    }
    const statusData = [...statusMap.entries()].map(([name, value]) => ({ name, value }));
    const statusColor: Record<string, string> = { Active: 'var(--color-chart-3)', 'Low Stock': 'var(--color-destructive)', 'Dead Stock': 'var(--color-chart-5)' };
    return (
      <div className="rounded-xl border border-border/70 bg-card p-4">
        <p className="text-[13px] font-semibold">Inventory Value & Health</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">Where your stock value is locked and which items need attention.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div>
            <p className="mb-1 text-[11px] font-medium text-muted-foreground">Top products by stock value</p>
            <div className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topStock} layout="vertical" margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} horizontal={false} />
                  <XAxis type="number" tickFormatter={(v: number) => inrCompact(v)} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={tooltipStyle} />
                  <Bar dataKey="value" name="Stock Value" fill="var(--color-chart-2)" radius={[0, 6, 6, 0]} animationDuration={700} animationEasing="ease-out" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium text-muted-foreground">Stock health status</p>
            <div className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={2}
                    stroke="none"
                    animationDuration={700} animationEasing="ease-out"
                    style={{ cursor: 'pointer' }}
                    onClick={(d: any) => { if (d?.name) onDrilldown({ kind: 'row', value: String(d.name) }); }}
                  >
                    {statusData.map((d) => <Cell key={d.name} fill={statusColor[d.name] ?? 'var(--color-chart-5)'} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // aging
  const buckets = [
    { key: 'current', label: 'Current' },
    { key: 'days_1_30', label: '1-30d' },
    { key: 'days_31_60', label: '31-60d' },
    { key: 'days_61_90', label: '61-90d' },
    { key: 'days_90_plus', label: '90+d' },
  ];
  const agingData = buckets.map((b) => {
    let receivable = 0;
    let payable = 0;
    for (const row of report.rows) {
      const val = Number(row[b.key] ?? 0);
      if (String(row.contact_type) === 'Customer') receivable += val;
      else payable += val;
    }
    return { name: b.label, Receivables: r2(receivable), Payables: r2(payable) };
  });
  return (
    <div className="rounded-xl border border-border/70 bg-card p-4">
      <p className="text-[13px] font-semibold">Aging Bucket Overview</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">How receivables and payables are spread across aging buckets. Higher 60+/90+ means cash-flow risk.</p>
      <div className="mt-3 h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={agingData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v: number) => inrCompact(v)} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
            <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Receivables" fill="var(--color-chart-3)" radius={[6, 6, 0, 0]} animationDuration={700} animationEasing="ease-out" style={{ cursor: 'pointer' }} onClick={() => onDrilldown({ kind: 'category', value: 'customer' })} />
            <Bar dataKey="Payables" fill="var(--color-warning)" radius={[6, 6, 0, 0]} animationDuration={700} animationEasing="ease-out" style={{ cursor: 'pointer' }} onClick={() => onDrilldown({ kind: 'category', value: 'supplier' })} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function r2(value: number): number {
  return Math.round(value * 100) / 100;
}

function trendLabel(period: string): string {
  if (/^\d{4}-\d{2}$/.test(period)) {
    const [y, m] = period.split('-').map(Number);
    return new Date(y, (m ?? 1) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(period)) {
    return new Date(`${period}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  }
  return period.replace(/_/g, ' ');
}

function ReportTrendChart({ report }: { report: ReportPayload }) {
  const tooltipStyle = { background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 12, fontSize: 12 };
  const data = (report.trend ?? []).map((t) => ({ ...t, label: trendLabel(String(t.period ?? '')) }));
  if (data.length === 0) return null;

  const wrap = (title: string, subtitle: string, chart: ReactNode) => (
    <div className="rounded-xl border border-border/70 bg-card p-4">
      <p className="text-[13px] font-semibold">{title}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>
      <div className="mt-3 h-[280px]">{chart}</div>
    </div>
  );

  if (report.type === 'profit-loss') {
    return wrap('Profit & Loss Trend', 'Monthly movement of revenue, costs, expenses, and net profit across the selected period.', (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => inrCompact(v)} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line type="monotone" dataKey="revenue" name="Revenue" stroke="var(--color-chart-3)" strokeWidth={2} dot={false} animationDuration={700} animationEasing="ease-out" />
          <Line type="monotone" dataKey="cogs" name="COGS" stroke="var(--color-warning)" strokeWidth={2} dot={false} animationDuration={700} animationEasing="ease-out" />
          <Line type="monotone" dataKey="expenses" name="Expenses" stroke="var(--color-destructive)" strokeWidth={2} dot={false} animationDuration={700} animationEasing="ease-out" />
          <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="var(--color-chart-2)" strokeWidth={2.5} dot={false} animationDuration={700} animationEasing="ease-out" />
        </LineChart>
      </ResponsiveContainer>
    ));
  }

  if (report.type === 'sales-register') {
    return wrap('Sales & Collection Trend', 'Daily sales, collections, and outstanding movement. Use this to spot collection gaps and sales spikes.', (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="salesTrend" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-chart-3)" stopOpacity={0.25} /><stop offset="100%" stopColor="var(--color-chart-3)" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => inrCompact(v)} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Area type="monotone" dataKey="sales" name="Net Sales" stroke="var(--color-chart-3)" fill="url(#salesTrend)" strokeWidth={2} animationDuration={700} animationEasing="ease-out" />
          <Line type="monotone" dataKey="collected" name="Collected" stroke="var(--color-chart-2)" strokeWidth={2} dot={false} animationDuration={700} animationEasing="ease-out" />
          <Line type="monotone" dataKey="outstanding" name="Outstanding" stroke="var(--color-warning)" strokeWidth={2} dot={false} animationDuration={700} animationEasing="ease-out" />
        </AreaChart>
      </ResponsiveContainer>
    ));
  }

  if (report.type === 'inventory-valuation') {
    return wrap('Stock Movement Trend', 'Daily quantity in vs quantity out for the selected period. Persistent high outflow with low inflow may signal replenishment risk.', (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="qtyIn" name="Qty In" fill="var(--color-chart-3)" radius={[4, 4, 0, 0]} animationDuration={700} animationEasing="ease-out" />
          <Bar dataKey="qtyOut" name="Qty Out" fill="var(--color-warning)" radius={[4, 4, 0, 0]} animationDuration={700} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    ));
  }

  // aging - bucket comparison already visual; show as labeled trend
  const agingLabels: Record<string, string> = { current: 'Current', days_1_30: '1-30d', days_31_60: '31-60d', days_61_90: '61-90d', days_90_plus: '90+d' };
  const agingData = data.map((d) => ({ ...d, label: agingLabels[String((d as any).period)] ?? String((d as any).period) }));
  return wrap('Aging Exposure Trend', 'Receivables and payables exposure across aging buckets. Larger right-side buckets indicate higher collection/payment risk.', (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={agingData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.5} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={(v: number) => inrCompact(v)} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} axisLine={false} tickLine={false} />
        <Tooltip formatter={(v) => inr(Number(v ?? 0))} contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Line type="monotone" dataKey="receivables" name="Receivables" stroke="var(--color-chart-3)" strokeWidth={2.5} dot={{ r: 3 }} animationDuration={700} animationEasing="ease-out" />
        <Line type="monotone" dataKey="payables" name="Payables" stroke="var(--color-warning)" strokeWidth={2.5} dot={{ r: 3 }} animationDuration={700} animationEasing="ease-out" />
      </LineChart>
    </ResponsiveContainer>
  ));
}

function ReportExplanation({ report }: { report: ReportPayload }) {
  const items = buildReportInsights(report);
  return (
    <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary-2">
          <Info className="size-4" />
        </span>
        <div>
          <p className="text-[13px] font-semibold">Report Explanation</p>
          <p className="text-[11px] text-muted-foreground">What these numbers mean and what to do next.</p>
        </div>
      </div>
      <div className="mt-3 space-y-2.5">
        {items.map((item, i) => (
          <div key={i} className="rounded-lg border border-border/60 bg-background/70 p-3">
            <p className="text-[12px] font-medium">{item.title}</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function buildReportInsights(report: ReportPayload): Array<{ title: string; body: string }> {
  const s = report.summary as Record<string, number | string | null>;
  if (report.type === 'profit-loss') {
    const revenue = Number(s.revenue ?? 0);
    const cogs = Number(s.cogs ?? 0);
    const gross = Number(s.grossProfit ?? 0);
    const opex = Number(s.operatingExpenses ?? 0);
    const net = Number(s.netProfit ?? 0);
    const grossMargin = revenue > 0 ? (gross / revenue) * 100 : 0;
    const netMargin = revenue > 0 ? (net / revenue) * 100 : 0;
    const expenseRows = report.rows
      .filter((r) => String(r.label ?? '').endsWith('expense') && String(r.label) !== 'Total Operating Expenses')
      .map((r) => ({ label: String(r.label).replace(/ expense$/, ''), amount: Math.abs(Number(r.amount ?? 0)) }))
      .sort((a, b) => b.amount - a.amount);
    const topExpense = expenseRows[0];
    return [
      {
        title: 'Revenue & COGS',
        body: `Revenue is ${inr(revenue)} (net of GST). COGS is ${inr(cogs)}, which is the direct cost of goods sold in this period. Gross Profit = Revenue − COGS = ${inr(gross)}.`,
      },
      {
        title: 'Margins',
        body: `Gross margin is ${pct(grossMargin, 2)} and net margin is ${pct(netMargin, 2)}. ${net >= 0 ? 'Positive net profit means the business covered its direct and operating costs.' : 'Negative net profit means expenses/COGS exceeded revenue; review pricing, purchasing, or cost control.'}`,
      },
      {
        title: 'Operating Expenses',
        body: topExpense
          ? `Total operating expenses are ${inr(opex)}. The largest expense category is ${topExpense.label} at ${inr(topExpense.amount)}. Track this category closely if you want to improve net profit.`
          : `Total operating expenses are ${inr(opex)}. No expense category breakdown is available for the selected filter.`,
      },
      {
        title: 'How to read this report',
        body: 'Use the P&L to judge profitability, not cash. A business can be profitable on paper but still have cash stuck in receivables. Compare this period with previous periods using date presets.',
      },
    ];
  }

  if (report.type === 'sales-register') {
    const totalSales = Number(s.totalSales ?? 0);
    const collected = Number(s.totalCollected ?? 0);
    const outstanding = Number(s.outstanding ?? 0);
    const count = Number(s.invoiceCount ?? 0);
    const grossTotal = report.rows.reduce((a, r) => a + Number(r.total ?? 0), 0);
    const collectionRate = grossTotal > 0 ? (collected / grossTotal) * 100 : 0;
    const overdueCount = report.rows.filter((r) => String(r.status) === 'overdue').length;
    return [
      {
        title: 'Sales Volume',
        body: `This register shows ${count} invoice(s) with net sales of ${inr(totalSales)}. Each row represents an invoice with taxable amount, GST, total, paid amount, and balance.`,
      },
      {
        title: 'Collection Health',
        body: `Collected: ${inr(collected)}. Outstanding: ${inr(outstanding)}. Collection rate is ${pct(collectionRate)} of gross invoice value. ${outstanding > 0 ? 'Outstanding balance means cash is yet to be received; follow up on partial/overdue invoices.' : 'No outstanding balance — collections are fully settled for this view.'}`,
      },
      {
        title: 'Risk Signals',
        body: overdueCount > 0
          ? `${overdueCount} invoice(s) are overdue. Prioritize these for follow-up to reduce cash-flow pressure.`
          : 'No overdue invoices in this filtered view. Keep monitoring due dates and partial payments.',
      },
      {
        title: 'How to read this report',
        body: 'Use status filters to focus on Paid, Partial, Overdue, or Sent invoices. The Balance column is the amount still receivable for each invoice; exports include the full result set.',
      },
    ];
  }

  if (report.type === 'inventory-valuation') {
    const assetValue = Number(s.assetValue ?? 0);
    const dead = Number(s.deadCount ?? 0);
    const low = Number(s.lowCount ?? 0);
    const products = Number(s.productCount ?? 0);
    const top = [...report.rows].sort((a, b) => Number(b.stock_value ?? 0) - Number(a.stock_value ?? 0))[0];
    return [
      {
        title: 'Stock Value Locked',
        body: `Total stock value is ${inr(assetValue)} across ${products} product(s). This is capital currently sitting in inventory at weighted-average/unit cost.`,
      },
      {
        title: 'Top Value Item',
        body: top
          ? `${String(top.name)} has the highest stock value at ${inr(Number(top.stock_value ?? 0))}. High-value items should be monitored for slow movement and overstocking.`
          : 'No products found in this view.',
      },
      {
        title: 'Stock Health',
        body: `Low stock: ${low} product(s). Dead stock: ${dead} product(s). Low stock risks missed sales; dead stock locks cash without movement in the selected period.`,
      },
      {
        title: 'How to read this report',
        body: 'Stock Value uses unit cost × current stock. Retail Value shows potential selling value. Qty In/Out show movement in the selected period; items with no movement and positive stock are flagged as Dead Stock.',
      },
    ];
  }

  // aging
  const receivables = Number(s.totalReceivables ?? 0);
  const payables = Number(s.totalPayables ?? 0);
  const overdue = Number(s.overdue ?? 0);
  const parties = Number(s.parties ?? 0);
  const netPosition = receivables - payables;
  return [
    {
      title: 'Receivables vs Payables',
      body: `Receivables (customers owe you): ${inr(receivables)}. Payables (you owe suppliers): ${inr(payables)}. Net position: ${inr(netPosition)} (${netPosition >= 0 ? 'more coming in than going out' : 'more owed than receivable'}).`,
    },
    {
      title: 'Overdue Risk',
      body: `Overdue amount across buckets 1-30/31-60/61-90/90+ is ${inr(overdue)}. Older buckets (60+ and 90+) are higher risk and should be prioritized for collection or supplier negotiation.`,
    },
    {
      title: 'Party Coverage',
      body: `This report covers ${parties} party/parties. Use the Party type filter to view only Customers (receivables) or Suppliers (payables).`,
    },
    {
      title: 'How to read this report',
      body: 'Current means not yet due. Aging buckets show how long money has been pending. Regularly review 90+ day balances — they often need firm follow-up or provisioning decisions.',
    },
  ];
}

function KpiTile({
  kpi,
  previous,
  comparison,
}: {
  kpi: ReportKpi;
  previous?: ReportKpi;
  comparison?: ReportPayload['comparison'];
}) {
  const value =
    kpi.kind === 'money' ? inr(kpi.value) : kpi.kind === 'percent' ? pct(kpi.value, 2) : qty(kpi.value);
  const delta = previous ? kpi.value - previous.value : null;
  const deltaPct = previous && Math.abs(previous.value) > 0 ? (delta! / Math.abs(previous.value)) * 100 : null;
  const positiveIsGood = !/cogs|expense|outstanding|overdue|payable|dead|low stock/i.test(kpi.label);
  const direction = delta === null ? 'flat' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
  const good = direction === 'flat' ? null : positiveIsGood ? direction === 'up' : direction === 'down';
  const deltaText =
    delta === null
      ? null
      : kpi.kind === 'money'
        ? `${delta > 0 ? '+' : delta < 0 ? '-' : ''}${inrCompact(Math.abs(delta))}`
        : kpi.kind === 'percent'
          ? `${delta > 0 ? '+' : ''}${pct(delta)}`
          : `${delta > 0 ? '+' : ''}${qty(delta)}`;

  return (
    <div className="rounded-lg border border-border/70 bg-muted/15 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {kpi.label}
      </p>
      <p className="num mt-1 text-[17px] font-semibold tracking-tight">{value}</p>
      {delta !== null && (
        <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium',
              good === null ? 'bg-muted text-muted-foreground' : good ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive',
            )}
          >
            {direction === 'up' ? <TrendingUp className="size-3" /> : direction === 'down' ? <TrendingDown className="size-3" /> : null}
            {deltaText}
            {deltaPct !== null ? ` (${deltaPct > 0 ? '+' : ''}${pct(deltaPct)})` : ''}
          </span>
          {comparison && (
            <span className="truncate text-muted-foreground">{comparison.mode === 'last_year' ? 'vs last year' : 'vs prev period'}</span>
          )}
        </div>
      )}
    </div>
  );
}

function ReportTable({
  report,
  rowFilter,
  onClearRowFilter,
  onReset,
}: {
  report: ReportPayload;
  rowFilter: string;
  onClearRowFilter: () => void;
  onReset: () => void;
}) {
  const filteredRows = useMemo(() => {
    if (!rowFilter) return report.rows;
    const needle = rowFilter.toLowerCase();
    return report.rows.filter((r) =>
      [r.status, r.contact_type, r.category, r.party, r.customer, r.name, r.label]
        .some((v) => String(v ?? '').toLowerCase() === needle),
    );
  }, [report.rows, rowFilter]);
  const filteredReport = useMemo(() => ({ ...report, rows: filteredRows }), [report, filteredRows]);
  const totals = useMemo(() => computeReportTotals(filteredReport), [filteredReport]);
  const visibleRows = filteredRows.slice(0, PREVIEW_LIMIT);
  const hiddenCount = filteredRows.length - visibleRows.length;

  if (filteredRows.length === 0) {
    return (
      <div className="grid min-h-[240px] place-items-center p-6 text-center">
        <div>
          <FileText className="mx-auto size-7 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium">{rowFilter ? 'No rows match this chart filter' : 'Nothing to report for this period'}</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {rowFilter ? `Filter: ${rowFilter}. Clear it to see all rows.` : 'Try a wider date range or clear the category filter.'}
          </p>
          <Button size="sm" variant="outline" className="mt-3" onClick={rowFilter ? onClearRowFilter : onReset}>
            <RefreshCw className="size-3.5" />
            {rowFilter ? 'Clear chart filter' : 'Reset filters'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {rowFilter && (
        <div className="flex items-center gap-2 border-b border-border/70 px-3 py-2 text-[11px]">
          <span className="text-muted-foreground">Chart filter:</span>
          <Badge variant="info">{rowFilter}</Badge>
          <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={onClearRowFilter}>
            Clear
          </Button>
        </div>
      )}
      <div className="max-h-[560px] overflow-auto">
        <Table stickyFirstColumn className={cn('w-full', report.columns.length > 8 ? 'min-w-[1080px]' : 'min-w-[680px]')}>
          <TableHeader>
            <TableRow>
              {report.columns.map((column) => (
                <TableHead
                  key={column.key}
                  className={cn(
                    'sticky top-0 z-10 bg-card',
                    column.align === 'right' && 'text-right',
                    column.align === 'center' && 'text-center',
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.map((row, rowIndex) => (
              <TableRow key={rowIndex}>
                {report.columns.map((column) => (
                  <ReportCell
                    key={column.key}
                    value={row[column.key]}
                    column={column}
                    row={row}
                    reportType={report.type}
                  />
                ))}
              </TableRow>
            ))}
          </TableBody>
          {totals && (
            <TableFooter>
              <TableRow>
                {report.columns.map((column, index) => (
                  <TableCell
                    key={column.key}
                    className={cn(
                      'num text-[12.5px] font-semibold',
                      column.align === 'right' && 'text-right',
                      column.align === 'center' && 'text-center',
                    )}
                  >
                    {index === 0
                      ? 'Total'
                      : totals[column.key] === undefined
                        ? ''
                        : formatReportCell(totals[column.key], column)}
                  </TableCell>
                ))}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-3 py-2 text-[11px] text-muted-foreground">
        <span>
          Showing {visibleRows.length.toLocaleString('en-IN')} of {filteredRows.length.toLocaleString('en-IN')} rows
          {rowFilter ? ` (filtered from ${report.rows.length.toLocaleString('en-IN')})` : ''}
          {hiddenCount > 0 ? ` · ${hiddenCount.toLocaleString('en-IN')} more in preview` : ''}
        </span>
        <span>{report.meta.category === 'All' ? 'All categories' : formatReportCell(report.meta.category, { key: 'category', label: 'Category' })}</span>
      </div>
    </div>
  );
}

function ReportCell({
  value,
  column,
  row,
  reportType,
}: {
  value: unknown;
  column: ReportColumn;
  row: Record<string, unknown>;
  reportType: ReportType;
}) {
  const emphasized = reportType === 'profit-loss' && row.bold === true;
  const numeric = Number(value);
  const alignment = cn(
    column.align === 'right' && 'text-right',
    column.align === 'center' && 'text-center',
  );

  if (column.key === 'status' || column.key === 'contact_type') {
    const raw = String(value ?? '');
    return (
      <TableCell className={alignment}>
        <Badge variant={statusVariant(raw)}>{formatReportCell(value, column)}</Badge>
      </TableCell>
    );
  }

  const linkTo =
    column.key === 'invoice_no' ? '/app/transactions'
    : column.key === 'customer' || column.key === 'party' ? '/app/clients'
    : column.key === 'name' && reportType === 'inventory-valuation' ? '/app/inventory'
    : null;

  return (
    <TableCell
      className={cn(
        alignment,
        (column.kind === 'money' || column.kind === 'number' || column.kind === 'percent') && 'num',
        emphasized && 'font-semibold',
        emphasized && numeric >= 0 && 'text-success',
        emphasized && numeric < 0 && 'text-destructive',
      )}
    >
      {linkTo && value ? (
        <Link to={linkTo} className="text-primary-2 underline-offset-2 hover:underline">
          {formatReportCell(value, column)}
        </Link>
      ) : formatReportCell(value, column)}
    </TableCell>
  );
}

function statusVariant(value: string): 'success' | 'warning' | 'danger' | 'info' | 'outline' {
  switch (value.toLowerCase()) {
    case 'paid':
    case 'active':
    case 'customer':
      return 'success';
    case 'partial':
    case 'low stock':
      return 'warning';
    case 'overdue':
    case 'cancelled':
    case 'dead stock':
      return 'danger';
    case 'sent':
    case 'supplier':
      return 'info';
    default:
      return 'outline';
  }
}

function PreviewSkeleton() {
  return (
    <div className="space-y-3 p-4">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-14 animate-pulse rounded-lg bg-muted/50" />
        ))}
      </div>
      {[0, 1, 2, 3, 4, 5].map((item) => (
        <div key={item} className="h-9 animate-pulse rounded bg-muted/40" />
      ))}
    </div>
  );
}

function today(): string {
  return localISO(new Date());
}

function localISO(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function fiscalYearStart(date = new Date()): string {
  const year = date.getMonth() + 1 >= 4 ? date.getFullYear() : date.getFullYear() - 1;
  return `${year}-04-01`;
}

function monthRange(offset: number): [string, string] {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  return [localISO(start), localISO(end)];
}

function quarterRange(): [string, string] {
  const now = new Date();
  const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
  return [localISO(new Date(now.getFullYear(), quarterStartMonth, 1)), today()];
}

function currentFiscalRange(): [string, string] {
  return [fiscalYearStart(), today()];
}

function previousFiscalRange(): [string, string] {
  const start = fiscalYearStart();
  const previousStart = new Date(`${start}T00:00:00Z`);
  previousStart.setUTCFullYear(previousStart.getUTCFullYear() - 1);
  const end = new Date(`${start}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() - 1);
  return [previousStart.toISOString().slice(0, 10), end.toISOString().slice(0, 10)];
}

const DATE_PRESETS: Array<{ label: string; range: () => [string, string] }> = [
  { label: 'This month', range: () => monthRange(0) },
  { label: 'Last month', range: () => monthRange(-1) },
  { label: 'This quarter', range: quarterRange },
  { label: 'This FY', range: currentFiscalRange },
  { label: 'Last FY', range: previousFiscalRange },
  { label: 'All time', range: () => ['2000-01-01', today()] },
];
