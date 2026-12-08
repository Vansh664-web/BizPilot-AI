import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BellRing,
  Bot,
  Check,
  ClipboardList,
  Copy,
  FileText,
  Loader2,
  PackagePlus,
  RefreshCw,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/sonner';
import { apiFetch } from '@/lib/api';
import { inr, inrCompact } from '@/lib/format';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Reminder {
  client: string;
  phone: string | null;
  outstanding: number;
  overdueDays: number;
  invoices: Array<{ invoice_no: string; balance: number }>;
  message: string;
}
interface RestockItem {
  product: string; sku: string; unit: string; onHand: number; minAlert: number;
  unitsSold30d: number; suggestedQty: number; estimatedCost: number;
}
interface RestockData {
  items: RestockItem[]; totalCost: number;
  supplier: { name: string; phone: string | null } | null;
  draft: { title: string; lines: string[]; totalCost: number };
  narrative: string;
}
interface DigestData { digest: string; facts: Record<string, any> }

export function AutomationsPage() {
  const [params] = useSearchParams();
  const initialFlow = params.get('flow') === 'restock' ? 'restock' : params.get('flow') === 'digest' ? 'digest' : 'reminders';
  const [tab, setTab] = useState(initialFlow);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [clientFilter, setClientFilter] = useState(params.get('client') ?? '');
  const [restock, setRestock] = useState<RestockData | null>(null);
  const [restockLoading, setRestockLoading] = useState(false);
  const [digest, setDigest] = useState<DigestData | null>(null);
  const [digestLoading, setDigestLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const loadReminders = useCallback(async () => {
    setRemindersLoading(true);
    try {
      const q = clientFilter ? `?client=${encodeURIComponent(clientFilter)}` : '';
      const res = await apiFetch<{ reminders: Reminder[] }>(`/automations/reminders${q}`);
      setReminders(res.reminders ?? []);
    } catch (err) {
      toast.error('Could not generate reminders', { description: err instanceof Error ? err.message : '' });
    } finally {
      setRemindersLoading(false);
    }
  }, [clientFilter]);

  const loadRestock = useCallback(async () => {
    setRestockLoading(true);
    try {
      setRestock(await apiFetch<RestockData>('/automations/restock'));
    } catch (err) {
      toast.error('Could not draft purchase order', { description: err instanceof Error ? err.message : '' });
    } finally {
      setRestockLoading(false);
    }
  }, []);

  const loadDigest = useCallback(async () => {
    setDigestLoading(true);
    try {
      setDigest(await apiFetch<DigestData>('/automations/digest'));
    } catch (err) {
      toast.error('Could not generate CEO digest', { description: err instanceof Error ? err.message : '' });
    } finally {
      setDigestLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'reminders') void loadReminders();
    if (tab === 'restock' && !restock) void loadRestock();
    if (tab === 'digest' && !digest) void loadDigest();
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1800);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy — select the text manually.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-success">AI Automation Suite</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">Workflows that run your business</h1>
          <p className="mt-1 text-[12.5px] text-muted-foreground">Reminders, reorder drafts, executive digests and strategic simulation.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-3 py-1.5 text-[11px] font-medium text-success">
          <Bot className="size-3.5" /> Powered by Gemini · business-scoped
        </span>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl bg-muted/40 p-1 sm:grid-cols-4">
          <TabsTrigger value="reminders" className="gap-1.5 text-[11.5px] sm:text-[12.5px]"><BellRing className="size-3.5" /> Payment Reminders</TabsTrigger>
          <TabsTrigger value="restock" className="gap-1.5 text-[11.5px] sm:text-[12.5px]"><PackagePlus className="size-3.5" /> Auto-Restock</TabsTrigger>
          <TabsTrigger value="digest" className="gap-1.5 text-[11.5px] sm:text-[12.5px]"><FileText className="size-3.5" /> CEO Digest</TabsTrigger>
          <TabsTrigger value="simulator" className="gap-1.5 text-[11.5px] sm:text-[12.5px]"><TrendingUp className="size-3.5" /> What-If Simulator</TabsTrigger>
        </TabsList>

        <TabsContent value="reminders" className="mt-4 space-y-4">
          <Card className="exec-card">
            <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
              <div>
                <CardTitle className="text-[14px]">Smart Payment Reminder Generator</CardTitle>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Personalised, polite messages with exact invoices and dues.</p>
              </div>
              <div className="flex items-center gap-2">
                <Input className="h-9 w-40 text-[12px]" placeholder="Filter client…" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} />
                <Button size="sm" className="rounded-full" onClick={() => void loadReminders()} disabled={remindersLoading}>
                  {remindersLoading ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />} Generate
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {remindersLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
              {!remindersLoading && reminders.map((r, i) => (
                <div key={`${r.client}-${i}`} className="rounded-xl border border-border bg-muted/20 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="grid size-8 place-items-center rounded-lg bg-warning/10 text-[10px] font-bold text-warning">{r.client.slice(0, 2).toUpperCase()}</span>
                      <div>
                        <p className="text-[12.5px] font-semibold">{r.client}</p>
                        <p className="text-[10.5px] text-muted-foreground">{r.invoices.length} invoices · {r.overdueDays}d overdue</p>
                      </div>
                    </div>
                    <span className="num text-[13px] font-semibold text-destructive">{inr(r.outstanding)}</span>
                  </div>
                  <p className="whitespace-pre-wrap rounded-lg border border-border bg-background/60 p-3 text-[12px] leading-relaxed">{r.message}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" className="rounded-full" onClick={() => void copy(r.message, `copy-${i}`)}>
                      {copied === `copy-${i}` ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} Copy
                    </Button>
                    {r.phone && (
                      <Button size="sm" variant="outline" className="rounded-full" asChild>
                        <a href={`https://wa.me/${r.phone.replace(/\D/g, '')}?text=${encodeURIComponent(r.message)}`} target="_blank" rel="noreferrer">
                          <Send className="size-3.5" /> Send on WhatsApp
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {!remindersLoading && !reminders.length && (
                <div className="py-10 text-center text-[12px] text-muted-foreground">No overdue clients need a reminder. 🎉</div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="restock" className="mt-4 space-y-4">
          <Card className="exec-card">
            <CardHeader className="flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-[14px]">Auto-Restock Purchase Order Drafter</CardTitle>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Reorder quantities based on 30-day sales velocity.</p>
              </div>
              <Button size="sm" variant="outline" className="rounded-full" onClick={() => void loadRestock()} disabled={restockLoading}>
                <RefreshCw className={restockLoading ? 'size-3.5 animate-spin' : 'size-3.5'} /> Recalculate
              </Button>
            </CardHeader>
            <CardContent>
              {restockLoading && <Skeleton className="h-64 w-full rounded-xl" />}
              {restock && (
                <>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/25 bg-warning/5 p-3">
                    <div>
                      <p className="text-[12px] font-semibold">{restock.draft.title}</p>
                      <p className="text-[11px] text-muted-foreground">Preferred supplier: {restock.supplier?.name ?? 'Not set'}</p>
                    </div>
                    <span className="num text-lg font-bold text-warning">{inr(restock.totalCost)}</span>
                  </div>
                  <div className="grid gap-4 lg:grid-cols-5">
                    <div className="overflow-x-auto lg:col-span-3">
                      <table className="w-full min-w-[560px] text-[12px]">
                        <thead><tr className="border-b border-border text-left text-[10.5px] uppercase tracking-wide text-muted-foreground">
                          <th className="py-2">Product</th><th className="text-right py-2">On hand</th><th className="text-right py-2">30d sales</th><th className="text-right py-2">Reorder</th><th className="text-right py-2">Est. cost</th>
                        </tr></thead>
                        <tbody>
                          {restock.items.map((item, i) => (
                            <tr key={i} className="border-b border-border/60">
                              <td className="py-2"><p className="font-medium">{item.product}</p><p className="text-[10px] text-muted-foreground">{item.sku}</p></td>
                              <td className="num text-right py-2">{item.onHand}</td>
                              <td className="num text-right py-2">{item.unitsSold30d}</td>
                              <td className="num text-right py-2 font-semibold text-primary-2">{item.suggestedQty} {item.unit}</td>
                              <td className="num text-right py-2">{inr(item.estimatedCost)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="space-y-3 lg:col-span-2">
                      <p className="text-[12px] leading-relaxed text-muted-foreground">{restock.narrative}</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full rounded-full"
                        onClick={() => void copy(
                          `${restock.draft.title}\nSupplier: ${restock.supplier?.name ?? ''}\n\n${restock.draft.lines.join('\n')}\n\nEstimated total: ${inr(restock.totalCost)}`,
                          'po',
                        )}
                      >
                        {copied === 'po' ? <Check className="size-3.5" /> : <ClipboardList className="size-3.5" />} Copy draft PO
                      </Button>
                    </div>
                  </div>
                </>
              )}
              {!restockLoading && !restock?.items.length && (
                <div className="py-10 text-center text-[12px] text-muted-foreground">All products are above reorder level. Nice.</div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="digest" className="mt-4">
          <Card className="exec-card">
            <CardHeader className="flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-[14px]">Automated Weekly CEO Digest</CardTitle>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Profit leaks, top SKUs, expense spikes and churn risks.</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => void loadDigest()} disabled={digestLoading}>
                  <RefreshCw className={digestLoading ? 'size-3.5 animate-spin' : 'size-3.5'} /> Regenerate
                </Button>
                {digest && <Button size="sm" variant="outline" className="rounded-full" onClick={() => void copy(digest.digest, 'digest')}>
                  {copied === 'digest' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} Copy
                </Button>}
              </div>
            </CardHeader>
            <CardContent>
              {digestLoading && <Skeleton className="h-72 w-full rounded-xl" />}
              {digest && (
                <div className="ai-markdown rounded-xl border border-border bg-muted/20 p-4 text-[12.5px] leading-relaxed">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{digest.digest}</ReactMarkdown>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="simulator" className="mt-4">
          <SimulatorTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ---------------------------------------------------------------------------

interface Baseline {
  products: Array<{ id: string; name: string; units_sold: number; revenue: number; cogs: number; gross_profit: number; margin_pct: number }>;
  totals: { units_sold: number; revenue: number; cogs: number; gross_profit: number };
}

function SimulatorTab() {
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [productId, setProductId] = useState('all');
  const [price, setPrice] = useState(0);
  const [cost, setCost] = useState(0);
  const [volume, setVolume] = useState(0);
  const [transport, setTransport] = useState(0);
  const [advice, setAdvice] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void apiFetch<Baseline>('/ai/baseline').then(setBaseline).catch(() => setBaseline(null));
  }, []);

  const selected = productId === 'all'
    ? { units: baseline?.totals.units_sold ?? 0, revenue: baseline?.totals.revenue ?? 0, cogs: baseline?.totals.cogs ?? 0 }
    : (() => { const p = baseline?.products.find((x) => x.id === productId); return { units: p?.units_sold ?? 0, revenue: p?.revenue ?? 0, cogs: p?.cogs ?? 0 }; })();

  const current = { profit: selected.revenue - selected.cogs, margin: selected.revenue ? ((selected.revenue - selected.cogs) / selected.revenue) * 100 : 0 };
  const revenue = selected.revenue * (1 + price / 100) * (1 + volume / 100);
  const cogs = selected.cogs * (1 + cost / 100) * (1 + volume / 100);
  const profit = revenue - cogs - transport;
  const margin = revenue ? (profit / revenue) * 100 : 0;

  const askAi = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ answer: string }>('/ai/what-if', {
        method: 'POST',
        body: JSON.stringify({
          product_name: productId === 'all' ? 'Whole store' : baseline?.products.find((p) => p.id === productId)?.name ?? 'Product',
          selling_price_change_pct: price, purchase_cost_change_pct: cost,
          volume_change_pct: volume, transport_cost: transport,
          current: { units_sold: selected.units, revenue: selected.revenue, cogs: selected.cogs, gross_profit: current.profit, net_margin_pct: current.margin },
          simulated: { units_sold: selected.units * (1 + volume / 100), revenue, cogs, gross_profit: profit, net_margin_pct: margin },
        }),
      });
      setAdvice(res.answer);
    } catch (err) {
      toast.error('AI analysis failed', { description: err instanceof Error ? err.message : '' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="exec-card">
        <CardHeader className="pb-2"><CardTitle className="text-[14px]">Adjust the scenario</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium">Product</label>
            <select
              className="h-10 w-full rounded-xl border border-input bg-surface-input px-3 text-[12px]"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
            >
              <option value="all">Whole store</option>
              {(baseline?.products ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <Slider label="Selling price change" value={price} onChange={setPrice} min={-50} max={100} suffix="%" />
          <Slider label="Purchase cost change" value={cost} onChange={setCost} min={-50} max={100} suffix="%" />
          <Slider label="Expected volume change" value={volume} onChange={setVolume} min={-50} max={100} suffix="%" />
          <Slider label="Transport cost" value={transport} onChange={setTransport} min={0} max={10000} step={100} suffix="₹" />
          <Button className="w-full rounded-full" onClick={() => void askAi()} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} Get AI strategy advice
          </Button>
          {advice && (
            <div className="ai-markdown rounded-xl border border-primary/25 bg-primary/5 p-3 text-[12px]">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{advice}</ReactMarkdown>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="exec-card">
        <CardHeader className="pb-2"><CardTitle className="text-[14px]">Projected outcome</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Projection label="Revenue" current={inr(selected.revenue)} next={inr(revenue)} delta={revenue - selected.revenue} money />
          <Projection label="COGS" current={inr(selected.cogs)} next={inr(cogs)} delta={cogs - selected.cogs} money />
          <Projection label="Transport" current={inr(0)} next={inr(transport)} delta={transport} money />
          <Projection label="Gross profit" current={inr(current.profit)} next={inr(profit)} delta={profit - current.profit} money />
          <Projection label="Net margin" current={`${current.margin.toFixed(1)}%`} next={`${margin.toFixed(1)}%`} delta={margin - current.margin} />
          <div className="mt-3 rounded-xl border border-success/25 bg-success/5 p-3">
            <p className="text-[10.5px] uppercase tracking-wide text-success">Projected profit</p>
            <p className="num mt-1 text-2xl font-bold">{inr(profit)}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Slider({ label, value, onChange, min, max, step = 1, suffix }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; suffix: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-[12px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="num font-semibold">{suffix === '₹' ? inr(value) : `${value > 0 ? '+' : ''}${value}%`}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-[var(--color-primary)]"
      />
    </div>
  );
}

function Projection({ label, current, next, delta, money }: { label: string; current: string; next: string; delta: number; money?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-3 py-2 text-[12px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex items-center gap-3">
        <span className="num text-muted-foreground">{current}</span>
        <span className="text-muted-foreground/50">→</span>
        <span className="num font-semibold">{next}</span>
        <span className={`num text-[10.5px] ${delta >= 0 ? 'text-success' : 'text-destructive'}`}>
          {delta >= 0 ? '+' : ''}{money ? inrCompact(delta) : `${delta.toFixed(1)}%`}
        </span>
      </span>
    </div>
  );
}
