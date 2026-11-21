import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowDownToLine,
  BarChart3,
  CalendarRange,
  FileSpreadsheet,
  FileText,
  Loader2,
  Package,
  RefreshCw,
  ScrollText,
  TrendingUp,
  Users,
} from 'lucide-react';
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
import { formatDate, inr, pct, qty } from '@/lib/format';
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
    tone: 'bg-amber-500/10 text-amber-700 dark:text-warning',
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

export function ReportsPage() {
  const { activeBusinessId } = useAuth();
  const [type, setType] = useState<ReportType>('profit-loss');
  const [range, setRange] = useState(() => ({ start: fiscalYearStart(), end: today() }));
  const [category, setCategory] = useState('');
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
  }, [type, range.start, range.end, category]);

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
        title="Reports"
        description="Board-ready statements from your live books. Preview every number before you download it."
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
          <div className="grid gap-3 md:grid-cols-[auto_1fr_1fr_auto] md:items-end">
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
            <span className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {loading ? (
                <>
                  <Loader2 className="size-3 animate-spin" /> Refreshing preview…
                </>
              ) : (
                <>
                  <span className="size-1.5 rounded-full bg-success" /> Up to date
                </>
              )}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-[15px]">{report?.meta.title ?? 'Report preview'}</CardTitle>
            <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
              {report
                ? `${report.meta.businessName}${report.meta.gstin ? ` · GSTIN ${report.meta.gstin}` : ''} · ${formatDate(report.meta.startDate)} – ${formatDate(report.meta.endDate)}`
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
              {report.kpis.map((kpi) => (
                <KpiTile key={kpi.label} kpi={kpi} />
              ))}
            </div>
          )}

          {loading && !report ? (
            <PreviewSkeleton />
          ) : report ? (
            <ReportTable
              report={report}
              onReset={() => { setCategory(''); setRange({ start: fiscalYearStart(), end: today() }); }}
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

function KpiTile({ kpi }: { kpi: ReportKpi }) {
  const value =
    kpi.kind === 'money' ? inr(kpi.value) : kpi.kind === 'percent' ? pct(kpi.value) : qty(kpi.value);
  return (
    <div className="rounded-lg border border-border/70 bg-muted/15 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {kpi.label}
      </p>
      <p className="num mt-1 text-[17px] font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function ReportTable({ report, onReset }: { report: ReportPayload; onReset: () => void }) {
  const totals = useMemo(() => computeReportTotals(report), [report]);
  const visibleRows = report.rows.slice(0, PREVIEW_LIMIT);
  const hiddenCount = report.rows.length - visibleRows.length;

  if (report.rows.length === 0) {
    return (
      <div className="grid min-h-[240px] place-items-center p-6 text-center">
        <div>
          <FileText className="mx-auto size-7 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium">Nothing to report for this period</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Try a wider date range or clear the category filter.
          </p>
          <Button size="sm" variant="outline" className="mt-3" onClick={onReset}>
            <RefreshCw className="size-3.5" />
            Reset filters
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-h-[560px] overflow-auto">
        <Table className={cn('w-full', report.columns.length > 8 ? 'min-w-[1080px]' : 'min-w-[680px]')}>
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
          Showing {visibleRows.length.toLocaleString('en-IN')} of {report.rows.length.toLocaleString('en-IN')} rows
          {hiddenCount > 0 ? ` · ${hiddenCount.toLocaleString('en-IN')} more in exports` : ''}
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
      {formatReportCell(value, column)}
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
