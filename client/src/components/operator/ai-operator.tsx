import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Copy,
  FileCheck2,
  FileText,
  Loader2,
  MessageCircle,
  PackagePlus,
  RefreshCw,
  Send,
  Sparkles,
  Sun,
  TrendingUp,
  TriangleAlert,
  Wallet,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/layout/page-header';
import { toast } from '@/components/ui/sonner';
import {
  fetchDayReport,
  useAiOperator,
  type DayReport,
  type OperatorAction,
  type OperatorArtifact,
  type OperatorSnapshot,
} from '@/hooks/use-ai-operator';
import { formatDate, inr, inrCompact, qty } from '@/lib/format';
import { cn } from '@/lib/utils';

const KIND_LABEL: Record<OperatorAction['kind'], string> = {
  restock_purchase: 'Purchase order',
  payment_followups: 'Payment follow-ups',
  replenishment_invoices: 'Draft invoices',
};

const KIND_ICON = {
  restock_purchase: PackagePlus,
  payment_followups: MessageCircle,
  replenishment_invoices: FileText,
} as const;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function statusTone(status: OperatorSnapshot['briefing']['status']) {
  if (status === 'critical') return 'bg-destructive/15 text-destructive border-destructive/30';
  if (status === 'watch') return 'bg-warning/15 text-warning border-warning/30';
  return 'bg-success/15 text-success border-success/30';
}

function statusLabel(status: OperatorSnapshot['briefing']['status']) {
  if (status === 'critical') return 'Needs attention';
  if (status === 'watch') return 'Watching';
  return 'On track';
}

function actionStatusVariant(status: OperatorAction['status']) {
  if (status === 'approved') return 'success' as const;
  if (status === 'rejected') return 'danger' as const;
  return 'warning' as const;
}

function priorityClass(priority: OperatorAction['priority']) {
  if (priority === 'critical') return 'bg-destructive/10 text-destructive border-destructive/20';
  if (priority === 'high') return 'bg-warning/10 text-warning border-warning/25';
  if (priority === 'medium') return 'bg-info/10 text-info border-info/20';
  return 'bg-muted text-muted-foreground border-border';
}

export function DashboardAiOperatorCard() {
  const { data, loading, error, busyId, refresh, approve, reject } = useAiOperator();

  const pending = useMemo(
    () => (data?.approvals ?? []).filter((action) => action.status === 'pending'),
    [data],
  );

  const handleApprove = async (action: OperatorAction) => {
    try {
      await approve(action.id);
      toast.success('Approved — AI prepared the document', {
        description: action.kind === 'payment_followups' ? 'Messages are ready to send.' : 'Open the operator workspace to review it.',
      });
    } catch (err) {
      toast.error('Could not approve this action', { description: err instanceof Error ? err.message : '' });
    }
  };

  const handleReject = async (action: OperatorAction) => {
    try {
      await reject(action.id);
      toast.info('Suggestion dismissed');
    } catch (err) {
      toast.error('Could not dismiss this action', { description: err instanceof Error ? err.message : '' });
    }
  };

  if (loading && !data) {
    return <Skeleton className="h-[320px] w-full rounded-2xl" />;
  }

  if (error && !data) {
    return (
      <Card className="border-destructive/25 bg-destructive/5">
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[13px] font-semibold">The AI operator could not load.</p>
            <p className="mt-1 text-[12px] text-muted-foreground">{error}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void refresh()}>
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;
  const metrics = data.briefing.metrics;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-accent-rose/25 bg-card text-foreground shadow-[0_18px_60px_-32px_rgba(255,30,110,0.35)]">
      <div className="pointer-events-none absolute -right-20 -top-28 size-72 rounded-full bg-accent-rose/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.55fr_0.9fr]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-rose/30 bg-accent-rose-soft px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-accent-rose-hover">
              <Sparkles className="size-3" /> AI Operator · Live
            </span>
            <span className={cn('rounded-full border px-2.5 py-1 text-[10px] font-semibold', statusTone(data.briefing.status))}>
              {statusLabel(data.briefing.status)}
            </span>
            <span className="inline-flex items-center gap-1 text-[10.5px] text-muted-foreground">
              <CalendarDays className="size-3" /> {formatDate(data.date)}
            </span>
          </div>

          <p className="mt-4 text-[11.5px] font-medium text-muted-foreground">{greeting()}, {data.business.name}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-[26px]">{data.briefing.headline}</h2>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">{data.briefing.summary}</p>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <BriefMetric label="Billed today" value={inr(metrics.todaySales)} icon={TrendingUp} />
            <BriefMetric label="Net profit" value={inr(metrics.todayProfit)} icon={Wallet} />
            <BriefMetric label="Overdue" value={inrCompact(metrics.overdueReceivables)} icon={TriangleAlert} tone="warning" />
            <BriefMetric label="Low stock" value={`${metrics.lowStockCount} item${metrics.lowStockCount === 1 ? '' : 's'}`} icon={PackagePlus} tone="warning" />
          </div>

          {pending.length > 0 && (
            <div className="mt-5 rounded-xl border border-border bg-surface-input/60 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  <ClipboardCheck className="size-3.5" /> Needs your approval
                </p>
                <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">{pending.length}</span>
              </div>
              <div className="space-y-2">
                {pending.slice(0, 3).map((action) => {
                  const Icon = KIND_ICON[action.kind];
                  return (
                    <div key={action.id} className="flex flex-col gap-2 rounded-lg border border-border bg-background/40 p-2.5 sm:flex-row sm:items-center">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-rose-soft text-accent-rose-hover">
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11.5px] font-semibold text-foreground">{action.title}</p>
                        <p className="truncate text-[10.5px] text-muted-foreground">{action.summary}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          size="sm"
                          className="h-7 rounded-full bg-primary px-2.5 text-[10.5px] text-primary-foreground hover:bg-primary/90"
                          disabled={busyId === action.id}
                          onClick={() => void handleApprove(action)}
                        >
                          {busyId === action.id ? <Loader2 className="size-3 animate-spin" /> : <Check className="size-3" />} Approve
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7 rounded-full text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                          disabled={busyId === action.id}
                          onClick={() => void handleReject(action)}
                          aria-label={`Dismiss ${action.title}`}
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px]">
            <Link to="/app/operator" className="inline-flex items-center gap-1.5 font-semibold text-primary-2 transition-colors hover:text-foreground">
              Open AI Operator <ArrowRight className="size-3.5" />
            </Link>
            {metrics.preparedDocs > 0 && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <FileCheck2 className="size-3.5 text-success" /> {metrics.preparedDocs} document{metrics.preparedDocs === 1 ? '' : 's'} prepared
              </span>
            )}
            {metrics.collectedToday > 0 && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Wallet className="size-3.5 text-success" /> {inr(metrics.collectedToday)} collected
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-border bg-background/40 p-4">
          <div className="flex items-center gap-3">
            <HealthRing score={data.briefing.healthScore} />
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Business health</p>
              <p className="text-[13px] font-semibold text-foreground">{statusLabel(data.briefing.status)}</p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">Margin, stock and collections</p>
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              <TriangleAlert className="size-3.5" /> What needs attention
            </p>
            <div className="space-y-2">
              {data.briefing.risks.slice(0, 3).map((risk, index) => (
                <div key={`${risk.title}-${index}`} className="flex gap-2">
                  <span className={cn(
                    'mt-1 size-1.5 shrink-0 rounded-full',
                    risk.level === 'critical' ? 'bg-destructive' : risk.level === 'warning' ? 'bg-warning' : 'bg-primary-2',
                  )} />
                  <div>
                    <p className="text-[11.5px] font-medium text-foreground">{risk.title}</p>
                    <p className="text-[10.5px] leading-relaxed text-muted-foreground">{risk.detail}</p>
                  </div>
                </div>
              ))}
              {!data.briefing.risks.length && <p className="text-[11px] text-muted-foreground">Nothing urgent. Keep the momentum.</p>}
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">AI notes</p>
            {data.briefing.highlights.slice(0, 2).map((highlight) => (
              <p key={highlight} className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">• {highlight}</p>
            ))}
          </div>

        </div>
      </div>
    </section>
  );
}

function BriefMetric({
  label,
  value,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  icon: typeof TrendingUp;
  tone?: 'default' | 'warning';
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-input/60 p-2.5">
      <div className="flex items-center gap-1.5 text-[9.5px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className={cn('size-3', tone === 'warning' ? 'text-warning' : 'text-success')} /> {label}
      </div>
      <p className="num mt-1 truncate text-[14px] font-semibold text-foreground">{value}</p>
    </div>
  );
}

function HealthRing({ score }: { score: number }) {
  const safe = Math.max(0, Math.min(100, Math.round(score)));
  const color = safe >= 70 ? '#10b981' : safe >= 45 ? '#f59e0b' : '#ff1e6e';
  return (
    <div className="relative grid size-16 shrink-0 place-items-center">
      <svg viewBox="0 0 36 36" className="size-16 -rotate-90">
        <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${(safe / 100) * 97.4} 97.4`}
        />
      </svg>
      <span className="absolute num text-[15px] font-bold text-foreground">{safe}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Full operator workspace
// ---------------------------------------------------------------------------

export function AiOperatorWorkspace() {
  const { data, loading, error, busyId, refresh, approve, reject } = useAiOperator();
  const [tab, setTab] = useState('briefing');
  const [report, setReport] = useState<DayReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const pending = (data?.approvals ?? []).filter((action) => action.status === 'pending');
  const prepared = data?.prepared ?? [];
  const preparedCount = prepared.reduce((sum, item) => sum + item.artifacts.length, 0);

  const loadReport = useCallback(async () => {
    setReportLoading(true);
    try {
      setReport(await fetchDayReport());
    } catch (err) {
      toast.error('Could not generate the day report', { description: err instanceof Error ? err.message : '' });
    } finally {
      setReportLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'report' && !report && !reportLoading) void loadReport();
  }, [tab, report, reportLoading, loadReport]);

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy — select the text manually.');
    }
  };

  const handleApprove = async (action: OperatorAction) => {
    try {
      await approve(action.id);
      toast.success('Approved — the AI prepared the documents');
    } catch (err) {
      toast.error('Could not approve this action', { description: err instanceof Error ? err.message : '' });
    }
  };

  const handleReject = async (action: OperatorAction) => {
    try {
      await reject(action.id);
      toast.info('Suggestion dismissed');
    } catch (err) {
      toast.error('Could not dismiss this action', { description: err instanceof Error ? err.message : '' });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="AI Operator"
        title="Run today with AI"
        description="Briefing, stock and dues detection, purchase decisions, prepared invoices and follow-ups, then a close-of-day report."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => void refresh()} disabled={loading}>
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} /> Refresh
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/app/dashboard"><CalendarDays className="size-3.5" /> Dashboard</Link>
            </Button>
          </>
        }
      />

      {loading && !data && <Skeleton className="h-[320px] w-full rounded-2xl" />}
      {error && !data && (
        <Card className="border-destructive/25 bg-destructive/5">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[13px] font-semibold">The AI operator could not load.</p>
              <p className="mt-1 text-[12px] text-muted-foreground">{error}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => void refresh()}>Retry</Button>
          </CardContent>
        </Card>
      )}

      {data && (
        <>
          <OperatorHero data={data} />

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl bg-muted/40 p-1 sm:grid-cols-4">
              <TabsTrigger value="briefing" className="gap-1.5 text-[11.5px] sm:text-[12.5px]"><Sun className="size-3.5" /> Briefing</TabsTrigger>
              <TabsTrigger value="approvals" className="gap-1.5 text-[11.5px] sm:text-[12.5px]">
                <ClipboardCheck className="size-3.5" /> Approvals
                {pending.length > 0 && <span className="rounded-full bg-warning/20 px-1.5 py-0.5 text-[9px] font-bold text-warning">{pending.length}</span>}
              </TabsTrigger>
              <TabsTrigger value="prepared" className="gap-1.5 text-[11.5px] sm:text-[12.5px]">
                <FileCheck2 className="size-3.5" /> Prepared
                {preparedCount > 0 && <span className="rounded-full bg-success/20 px-1.5 py-0.5 text-[9px] font-bold text-success">{preparedCount}</span>}
              </TabsTrigger>
              <TabsTrigger value="report" className="gap-1.5 text-[11.5px] sm:text-[12.5px]"><Clock3 className="size-3.5" /> Day report</TabsTrigger>
            </TabsList>

            <TabsContent value="briefing" className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-3">
                <Card className="exec-card lg:col-span-2">
                  <CardContent className="p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-success">Today's operating plan</p>
                    <h3 className="mt-1 text-[17px] font-semibold">What the AI is watching</h3>
                    <div className="mt-4 space-y-3">
                      {data.briefing.highlights.map((highlight) => (
                        <div key={highlight} className="flex gap-2.5 rounded-xl border border-border bg-muted/20 p-3">
                          <BadgeCheck className="mt-0.5 size-4 shrink-0 text-success" />
                          <p className="text-[12px] leading-relaxed text-muted-foreground">{highlight}</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      <MiniStat label="Invoices today" value={String(data.briefing.metrics.todayInvoices)} />
                      <MiniStat label="Stock value" value={inrCompact(data.briefing.metrics.stockValue)} />
                      <MiniStat label="Receivables" value={inrCompact(data.briefing.metrics.totalReceivables)} />
                    </div>
                  </CardContent>
                </Card>
                <Card className="exec-card">
                  <CardContent className="p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-warning">Risk radar</p>
                    <h3 className="mt-1 text-[17px] font-semibold">Needs attention</h3>
                    <div className="mt-4 space-y-3">
                      {data.briefing.risks.map((risk, index) => (
                        <div key={`${risk.title}-${index}`} className="rounded-xl border border-border p-3">
                          <p className="flex items-center gap-1.5 text-[11.5px] font-semibold">
                            <span className={cn(
                              'size-1.5 rounded-full',
                              risk.level === 'critical' ? 'bg-destructive' : risk.level === 'warning' ? 'bg-warning' : 'bg-info',
                            )} />
                            {risk.title}
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{risk.detail}</p>
                        </div>
                      ))}
                      {!data.briefing.risks.length && <p className="py-6 text-center text-[12px] text-muted-foreground">No risks detected right now.</p>}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="exec-card border-success/20 bg-success/5">
                <CardContent className="p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-success">The daily loop</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-4">
                    {[
                      ['1', 'Briefing', 'Sales, dues and stock in one view.'],
                      ['2', 'Decide', 'Approve or dismiss AI suggestions.'],
                      ['3', 'Prepare', 'POs, invoices and follow-ups are drafted.'],
                      ['4', 'Close', 'Review the end-of-day performance report.'],
                    ].map(([step, title, detail]) => (
                      <div key={step} className="rounded-xl border border-success/15 bg-card/60 p-3">
                        <span className="grid size-6 place-items-center rounded-full bg-success/15 text-[10px] font-bold text-success">{step}</span>
                        <p className="mt-2 text-[12px] font-semibold">{title}</p>
                        <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted-foreground">{detail}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="approvals" className="space-y-4">
              {pending.length === 0 && (
                <Card className="exec-card">
                  <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
                    <span className="grid size-12 place-items-center rounded-2xl bg-success/10 text-success"><BadgeCheck className="size-6" /></span>
                    <p className="text-[13px] font-semibold">Nothing waiting for approval</p>
                    <p className="max-w-md text-[11.5px] leading-relaxed text-muted-foreground">
                      The AI operator keeps checking stock, demand and dues. New decisions will appear here automatically.
                    </p>
                  </CardContent>
                </Card>
              )}
              {data.approvals.map((action) => (
                <OperatorActionCard
                  key={action.id}
                  action={action}
                  busy={busyId === action.id}
                  onApprove={() => void handleApprove(action)}
                  onReject={() => void handleReject(action)}
                  onCopy={copy}
                  copied={copied}
                />
              ))}
            </TabsContent>

            <TabsContent value="prepared" className="space-y-4">
              {prepared.length === 0 && (
                <Card className="exec-card">
                  <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
                    <span className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"><FileCheck2 className="size-6" /></span>
                    <p className="text-[13px] font-semibold">No prepared documents yet</p>
                    <p className="max-w-md text-[11.5px] leading-relaxed text-muted-foreground">Approve an action in the approvals tab and the AI will prepare the purchase order, invoices or follow-up messages here.</p>
                    <Button size="sm" variant="outline" className="mt-2" onClick={() => setTab('approvals')}>Review approvals</Button>
                  </CardContent>
                </Card>
              )}
              {prepared.map((group) => (
                <Card key={group.actionId} className="exec-card">
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-success">Prepared by AI</p>
                        <h3 className="mt-0.5 text-[15px] font-semibold">{group.actionTitle}</h3>
                      </div>
                      <Badge variant="success">{group.artifacts.length} document{group.artifacts.length === 1 ? '' : 's'}</Badge>
                    </div>
                    <div className="mt-4 grid gap-3 lg:grid-cols-2">
                      {group.artifacts.map((artifact, index) => (
                        <ArtifactCard
                          key={`${artifact.label}-${index}`}
                          artifact={artifact}
                          copyKey={`${group.actionId}-${index}`}
                          copied={copied}
                          onCopy={copy}
                        />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </TabsContent>

            <TabsContent value="report" className="space-y-4">
              <Card className="exec-card">
                <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-info">End-of-day</p>
                    <h3 className="mt-0.5 text-[17px] font-semibold">Today's performance report</h3>
                    <p className="mt-1 text-[11.5px] text-muted-foreground">What sold, what was collected, what the AI prepared, and tomorrow's focus.</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => void loadReport()} disabled={reportLoading}>
                    <RefreshCw className={cn('size-3.5', reportLoading && 'animate-spin')} /> {report ? 'Regenerate' : 'Generate report'}
                  </Button>
                </CardContent>
              </Card>
              {reportLoading && <Skeleton className="h-80 w-full rounded-2xl" />}
              {report && <DayReportCard report={report} />}
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}

function OperatorHero({ data }: { data: OperatorSnapshot }) {
  const metrics = data.briefing.metrics;
  return (
    <section className="relative overflow-hidden rounded-2xl border border-accent-rose/25 bg-card text-foreground shadow-[0_18px_60px_-32px_rgba(255,30,110,0.35)]">
      <div className="pointer-events-none absolute -right-20 -top-28 size-72 rounded-full bg-accent-rose/15 blur-3xl" />
      <div className="relative grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.6fr_0.9fr]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-rose/30 bg-accent-rose-soft px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-accent-rose-hover">
              <Sparkles className="size-3" /> AI Operator · Live
            </span>
            <span className={cn('rounded-full border px-2.5 py-1 text-[10px] font-semibold', statusTone(data.briefing.status))}>{statusLabel(data.briefing.status)}</span>
            <span className="inline-flex items-center gap-1 text-[10.5px] text-muted-foreground"><CalendarDays className="size-3" /> {formatDate(data.date)}</span>
          </div>
          <p className="mt-4 text-[11.5px] font-medium text-muted-foreground">{greeting()}, {data.business.name}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-[26px]">{data.briefing.headline}</h2>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">{data.briefing.summary}</p>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <BriefMetric label="Billed today" value={inr(metrics.todaySales)} icon={TrendingUp} />
            <BriefMetric label="Net profit" value={inr(metrics.todayProfit)} icon={Wallet} />
            <BriefMetric label="Overdue" value={inrCompact(metrics.overdueReceivables)} icon={TriangleAlert} tone="warning" />
            <BriefMetric label="Low stock" value={`${metrics.lowStockCount} item${metrics.lowStockCount === 1 ? '' : 's'}`} icon={PackagePlus} tone="warning" />
          </div>
        </div>
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-background/40 p-4">
          <div className="flex items-center gap-3">
            <HealthRing score={data.briefing.healthScore} />
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Business health</p>
              <p className="text-[13px] font-semibold text-foreground">{statusLabel(data.briefing.status)}</p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">Margin, stock and collections</p>
            </div>
          </div>
          <div className="border-t border-border pt-3">
            <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">What needs attention</p>
            <div className="space-y-2">
              {data.briefing.risks.slice(0, 3).map((risk, index) => (
                <div key={`${risk.title}-${index}`} className="flex gap-2">
                  <span className={cn('mt-1 size-1.5 shrink-0 rounded-full', risk.level === 'critical' ? 'bg-destructive' : risk.level === 'warning' ? 'bg-warning' : 'bg-primary-2')} />
                  <div>
                    <p className="text-[11.5px] font-medium text-foreground">{risk.title}</p>
                    <p className="text-[10.5px] leading-relaxed text-muted-foreground">{risk.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function OperatorActionCard({
  action,
  busy,
  onApprove,
  onReject,
  onCopy,
  copied,
}: {
  action: OperatorAction;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onCopy: (text: string, key: string) => void;
  copied: string | null;
}) {
  const Icon = KIND_ICON[action.kind];
  const clients = Array.isArray(action.payload?.clients) ? action.payload.clients as Array<Record<string, any>> : [];
  const items = Array.isArray(action.payload?.items) ? action.payload.items as Array<Record<string, any>> : [];

  return (
    <Card className="exec-card overflow-hidden">
      <CardContent className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-2"><Icon className="size-5" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{KIND_LABEL[action.kind]}</Badge>
                <span className={cn('rounded-full border px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide', priorityClass(action.priority))}>{action.priority}</span>
                <Badge variant={actionStatusVariant(action.status)}>{action.status}</Badge>
              </div>
              <h3 className="mt-1.5 text-[15px] font-semibold">{action.title}</h3>
              <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{action.summary}</p>
            </div>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {action.kind === 'restock_purchase' ? 'Est. spend' : action.kind === 'payment_followups' ? 'To collect' : 'Draft value'}
            </p>
            <p className="num text-lg font-bold">{inr(action.impactAmount)}</p>
            <p className="text-[10px] text-muted-foreground">{action.confidence}% confidence</p>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-border bg-muted/20 p-3">
          <p className="text-[11px] leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">Why:</span> {action.reason}</p>
        </div>

        {action.status === 'pending' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={onApprove} disabled={busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Approve & prepare
            </Button>
            <Button size="sm" variant="outline" onClick={onReject} disabled={busy}>
              <X className="size-3.5" /> Dismiss
            </Button>
          </div>
        )}

        {action.kind === 'restock_purchase' && items.length > 0 && (
          <details className="group mt-3 rounded-xl border border-border p-3">
            <summary className="cursor-pointer list-none text-[11.5px] font-semibold text-primary-2">
              Review {items.length} purchase line{items.length === 1 ? '' : 's'}
            </summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-[11px]">
                <thead>
                  <tr className="border-b border-border text-left text-[9.5px] uppercase tracking-wide text-muted-foreground">
                    <th className="py-2">Product</th>
                    <th className="py-2 text-right">On hand</th>
                    <th className="py-2 text-right">30d sold</th>
                    <th className="py-2 text-right">Suggested</th>
                    <th className="py-2 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={String(item.productId)} className="border-b border-border/50">
                      <td className="py-2">
                        <p className="font-medium">{String(item.name)}</p>
                        <p className="text-[9.5px] text-muted-foreground">{String(item.sku ?? '')}</p>
                      </td>
                      <td className="num py-2 text-right">{qty(item.onHand)}</td>
                      <td className="num py-2 text-right">{qty(item.unitsSold30d)}</td>
                      <td className="num py-2 text-right font-semibold text-primary-2">{qty(item.suggestedQty)} {String(item.unit ?? '')}</td>
                      <td className="num py-2 text-right">{inr(item.estimatedCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}

        {action.kind === 'payment_followups' && clients.length > 0 && (
          <details className="group mt-3 rounded-xl border border-border p-3">
            <summary className="cursor-pointer list-none text-[11.5px] font-semibold text-primary-2">Review {clients.length} prepared message{clients.length === 1 ? '' : 's'}</summary>
            <div className="mt-3 space-y-2">
              {clients.map((client, index) => (
                <div key={`${String(client.contactId)}-${index}`} className="rounded-lg border border-border bg-background/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold">{String(client.name)}</p>
                    <span className="num text-[11px] font-semibold text-destructive">{inr(client.outstanding)} · {String(client.overdueDays)}d</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{String(client.message ?? '')}</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mt-1 h-7 px-0 text-[10.5px]"
                    onClick={() => onCopy(String(client.message ?? ''), `${action.id}-${index}`)}
                  >
                    {copied === `${action.id}-${index}` ? <Check className="size-3" /> : <Copy className="size-3" />} Copy message
                  </Button>
                </div>
              ))}
            </div>
          </details>
        )}

        {action.kind === 'replenishment_invoices' && clients.length > 0 && (
          <details className="group mt-3 rounded-xl border border-border p-3">
            <summary className="cursor-pointer list-none text-[11.5px] font-semibold text-primary-2">Review {clients.length} draft invoice{clients.length === 1 ? '' : 's'}</summary>
            <div className="mt-3 space-y-2">
              {clients.map((client, index) => (
                <div key={`${String(client.contactId)}-${index}`} className="rounded-lg border border-border bg-background/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold">{String(client.name)}</p>
                    <span className="num text-[11px] font-semibold">{inr(client.total)}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] text-muted-foreground">{String(client.rationale ?? '')}</p>
                  <p className="mt-1 text-[10.5px] text-muted-foreground">
                    {(Array.isArray(client.items) ? client.items : []).map((item: Record<string, any>) => `${String(item.name)} × ${qty(item.qty)}`).join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </details>
        )}

        {action.preparedDocs.length > 0 && (
          <div className="mt-3 rounded-xl border border-success/20 bg-success/5 p-3">
            <p className="text-[11px] font-semibold text-success">Prepared documents</p>
            <div className="mt-2 space-y-1.5">
              {action.preparedDocs.map((artifact, index) => (
                <div key={`${artifact.label}-${index}`} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate">{artifact.label}</span>
                  {artifact.amount ? <span className="num font-semibold">{inr(artifact.amount)}</span> : null}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ArtifactCard({
  artifact,
  copied,
  copyKey,
  onCopy,
}: {
  artifact: OperatorArtifact;
  copied: string | null;
  copyKey: string;
  onCopy: (text: string, key: string) => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/15 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-success/10 text-success">
            {artifact.kind === 'message' ? <MessageCircle className="size-4" /> : artifact.kind === 'draft_invoice' ? <FileText className="size-4" /> : <ClipboardList className="size-4" />}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold">{artifact.label}</p>
            {artifact.number && <p className="font-mono text-[10px] text-muted-foreground">{artifact.number}</p>}
          </div>
        </div>
        {artifact.amount ? <span className="num shrink-0 text-[12px] font-bold">{inr(artifact.amount)}</span> : null}
      </div>
      {artifact.body && (
        <p className="mt-2 max-h-28 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background/60 p-2 text-[10.5px] leading-relaxed text-muted-foreground">
          {artifact.body}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {artifact.body && (
          <Button size="sm" variant="outline" className="h-7 text-[10.5px]" onClick={() => onCopy(artifact.body ?? '', copyKey)}>
            {copied === copyKey ? <Check className="size-3" /> : <Copy className="size-3" />} Copy
          </Button>
        )}
        {artifact.kind === 'message' && artifact.href && (
          <Button size="sm" variant="outline" className="h-7 text-[10.5px]" asChild>
            <a href={artifact.href} target="_blank" rel="noreferrer"><Send className="size-3" /> WhatsApp</a>
          </Button>
        )}
        {(artifact.kind === 'purchase_order' || artifact.kind === 'draft_invoice') && (
          <Button size="sm" variant="ghost" className="h-7 text-[10.5px]" asChild>
            <Link to="/app/transactions">Open in transactions <ArrowRight className="size-3" /></Link>
          </Button>
        )}
      </div>
    </div>
  );
}

function DayReportCard({ report }: { report: DayReport }) {
  return (
    <div className="space-y-4">
      <Card className="exec-card overflow-hidden border-info/20">
        <CardContent className="bg-gradient-to-r from-info/10 via-card to-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-info">Close of day · {formatDate(report.date)}</p>
              <h3 className="mt-1 text-[19px] font-semibold">{report.headline}</h3>
            </div>
            <Badge variant="info">Generated {new Date(report.generatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</Badge>
          </div>
          <p className="mt-2 max-w-3xl text-[12.5px] leading-relaxed text-muted-foreground">{report.summary}</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <ReportMetric label="Sales" value={inr(report.metrics.sales)} />
            <ReportMetric label="Net profit" value={inr(report.metrics.netProfit)} />
            <ReportMetric label="Collected" value={inr(report.metrics.collected)} />
            <ReportMetric label="Expenses" value={inr(report.metrics.expenses)} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="exec-card lg:col-span-2">
          <CardContent className="p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-success">Performance</p>
            <h3 className="mt-0.5 text-[15px] font-semibold">Highlights</h3>
            <div className="mt-3 space-y-2">
              {report.highlights.map((highlight) => (
                <div key={highlight} className="flex gap-2 rounded-xl border border-border bg-muted/20 p-3">
                  <BadgeCheck className="mt-0.5 size-4 shrink-0 text-success" />
                  <p className="text-[11.5px] leading-relaxed text-muted-foreground">{highlight}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">Top products</p>
                <div className="space-y-1.5">
                  {report.topProducts.map((product) => (
                    <div key={product.name} className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="truncate">{product.name}</span>
                      <span className="num shrink-0 font-semibold">{inrCompact(product.revenue)}</span>
                    </div>
                  ))}
                  {!report.topProducts.length && <p className="text-[11px] text-muted-foreground">No sales today.</p>}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">Top clients</p>
                <div className="space-y-1.5">
                  {report.topClients.map((client) => (
                    <div key={client.name} className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="truncate">{client.name}</span>
                      <span className="num shrink-0 font-semibold">{inrCompact(client.amount)}</span>
                    </div>
                  ))}
                  {!report.topClients.length && <p className="text-[11px] text-muted-foreground">No invoices today.</p>}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="exec-card">
          <CardContent className="p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-warning">Tomorrow</p>
            <h3 className="mt-0.5 text-[15px] font-semibold">AI focus list</h3>
            <div className="mt-3 space-y-2">
              {report.tomorrow.map((item) => (
                <div key={item} className="flex gap-2 rounded-xl border border-border p-3">
                  <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-warning" />
                  <p className="text-[11.5px] leading-relaxed text-muted-foreground">{item}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <MiniStat label="Approved" value={String(report.operations.approved)} />
              <MiniStat label="Prepared docs" value={String(report.operations.preparedDocs)} />
              <MiniStat label="Pending" value={String(report.operations.pending)} />
              <MiniStat label="Invoices" value={String(report.metrics.invoices)} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ReportMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card/70 p-3">
      <p className="text-[9.5px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="num mt-1 text-[15px] font-bold">{value}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-2.5">
      <p className="text-[9.5px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="num mt-0.5 text-[13px] font-semibold">{value}</p>
    </div>
  );
}
