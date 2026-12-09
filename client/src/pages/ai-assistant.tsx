import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  UserRound,
  WandSparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/layout/page-header';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { inr } from '@/lib/format';
import { toast } from '@/components/ui/sonner';
import { SoundManager } from '@/lib/sound-manager';
import { cn } from '@/lib/utils';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
}

interface BaselineProduct {
  id: string;
  name: string;
  units_sold: number;
  revenue: number;
  cogs: number;
  gross_profit: number;
  margin_pct: number;
}

interface BaselinePayload {
  period: string;
  products: BaselineProduct[];
  totals: {
    units_sold: number;
    revenue: number;
    cogs: number;
    gross_profit: number;
  };
}

interface MonthlyPoint {
  month: string;
  revenue: number;
  cogs: number;
  expenses: number;
  netProfit: number;
}

interface SimResult {
  units_sold: number;
  revenue: number;
  cogs: number;
  gross_profit: number;
  net_margin_pct: number;
}

const SUGGESTIONS = [
  'What was my actual net profit this month?',
  'Which products need restocking urgently?',
  'Who owes me the most money?',
  "Compare this month's sales to last month",
];

export function AiAssistantPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="BizPilot AI"
        title="AI Assistant"
        description="Answers grounded only in your own business data. Nothing here invents numbers."
        actions={
          <BadgeAI />
        }
      />
      <Tabs defaultValue="chat">
        <TabsList>
          <TabsTrigger value="chat"><MessageCircle className="size-3.5" /> Chat</TabsTrigger>
          <TabsTrigger value="simulator"><WandSparkles className="size-3.5" /> What-If Simulator</TabsTrigger>
        </TabsList>
        <TabsContent value="chat"><ChatTab /></TabsContent>
        <TabsContent value="simulator"><SimulatorTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function BadgeAI() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11.5px] font-medium text-primary-2">
      <Sparkles className="size-3.5" /> gemini-3.5-flash · server-only
    </span>
  );
}

// ---------------------------------------------------------------------------
// Chat tab — persisted history + suggested prompts + Markdown responses
// ---------------------------------------------------------------------------

function ChatTab() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void apiFetch<{ data: ChatMessage[] }>('/ai/history')
      .then((r) => setMessages(r.data ?? []))
      .catch(() => undefined)
      .finally(() => setHistoryLoading(false));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const ask = useCallback(async (text: string) => {
    const question = text.trim();
    if (!question || sending) return;
    setInput('');
    setSending(true);
    // optimistic user message
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, role: 'user', content: question, created_at: new Date().toISOString() },
    ]);
    try {
      await apiFetch<{ answer: string }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: question }),
      });
      // Reload the canonical history so the temp id is replaced by DB ids.
      const hist = await apiFetch<{ data: ChatMessage[] }>('/ai/history');
      setMessages(hist.data ?? []);
      SoundManager.play('aiDone');
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      toast.error('Could not reach BizPilot AI', { description: err instanceof Error ? err.message : '' });
    } finally {
      setSending(false);
    }
  }, [sending]);

  const clearHistory = async () => {
    try {
      await apiFetch('/ai/history', { method: 'DELETE' });
      setMessages([]);
      toast.success('Conversation cleared');
    } catch (err) {
      toast.error('Could not clear history', { description: err instanceof Error ? err.message : '' });
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <Card className="relative flex min-h-[560px] flex-col overflow-hidden border-border/70">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-rose/60 to-transparent" />
        <CardHeader className="flex-row items-center justify-between border-b border-border/70 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-xl gradient-ai text-white shadow-md shadow-accent-rose/25">
              <Sparkles className="size-4" />
            </span>
            <div>
              <CardTitle className="text-[15px]">Ask your business</CardTitle>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">Grounded in your live products, invoices and expenses.</p>
            </div>
          </div>
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearHistory} title="Clear conversation">
              <Trash2 className="size-3.5" /> Clear
            </Button>
          )}
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          {historyLoading && (
            <div className="space-y-4" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <Skeleton className="size-7 shrink-0 rounded-full" />
                  <Skeleton className="h-16 w-3/4 rounded-xl" />
                </div>
              ))}
            </div>
          )}
          {!historyLoading && messages.length === 0 && !sending && (
            <div className="m-auto w-full max-w-md px-2 py-6 text-center">
              <div className="relative mx-auto grid size-16 place-items-center rounded-2xl gradient-ai text-white shadow-lg shadow-accent-rose/30 animate-pulse-glow">
                <Sparkles className="size-7" />
                <span className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/20" />
              </div>
              <h3 className="mt-4 font-heading text-lg font-semibold">Ask your business anything</h3>
              <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">
                Profit, stock, dues, customers — every answer is grounded in your own data from this workspace.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void ask(s)}
                    className="rounded-full border border-accent-rose/20 bg-accent-rose-soft/60 px-3 py-1.5 text-[11.5px] font-medium text-accent-rose-hover transition-colors hover:border-accent-rose/45 hover:bg-accent-rose-soft"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="mt-5 rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-lg gradient-ai text-white">
                    <Sparkles className="size-3.5" />
                  </span>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Sample answer</p>
                </div>
                <p className="mt-2.5 text-[13px] font-medium leading-snug">Which products should I reorder this week?</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-foreground/90">
                  Reorder 120 units of Premium Basmati Rice 5kg, 150 units of Toor Dal 1kg and 55 units of Groundnut Oil 5L. These products are below their reorder levels and have sold consistently in the last 30 days.
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-muted-foreground">
                  <span>Source data used: inventory + sales snapshot</span>
                  <span>Last updated: Just now</span>
                  <span>Confidence: Based on 72 transactions and 12 products</span>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">Create account to save this.</p>
              </div>
            </div>
          )}
          {messages.map((m) => (
            <ChatBubble key={m.id} message={m} />
          ))}
          {sending && (
            <div className="flex items-center gap-2.5 text-[12px] text-muted-foreground">
              <span className="grid size-7 shrink-0 place-items-center rounded-full gradient-ai text-white shadow-sm shadow-accent-rose/25">
                <Sparkles className="size-3.5" />
              </span>
              <span className="flex gap-1">
                <span className="size-1.5 animate-bounce rounded-full bg-accent-rose [animation-delay:0ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-accent-rose [animation-delay:150ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-accent-rose [animation-delay:300ms]" />
              </span>
              BizPilot AI is thinking…
            </div>
          )}
          <div ref={endRef} />
        </CardContent>
        <div className="border-t border-border/70 p-3">
          <form
            onSubmit={(e) => { e.preventDefault(); void ask(input); }}
            className="flex items-center gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about profit, stock, customers…"
              disabled={sending}
              className="h-11 flex-1 rounded-xl"
              aria-label="Ask BizPilot AI"
            />
            <Button
              type="submit"
              size="icon"
              className="size-11 shrink-0 rounded-xl shadow-md shadow-primary/25"
              disabled={sending || !input.trim()}
              aria-label="Send message"
            >
              {sending ? (
                <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </form>
        </div>
      </Card>

      <Card className="h-fit border-border/70">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-[13px]">
            <Sparkles className="size-3.5 text-primary-2" /> Suggested questions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void ask(s)}
              disabled={sending}
              className="w-full rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-left text-[12.5px] leading-relaxed text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-60"
            >
              {s}
            </button>
          ))}
          <div className="flex items-start gap-2 rounded-xl border border-success/15 bg-success/5 p-2.5 pt-2">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" />
            <p className="text-[10.5px] leading-relaxed text-muted-foreground">
              Answers come from a server-side snapshot of your business only. Nothing is sent from other tenants.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard can be blocked; silently keep the copy button usable.
    }
  };

  return (
    <div className={cn('flex gap-2.5', isUser && 'flex-row-reverse')}>
      <div className={cn('grid size-7 shrink-0 place-items-center rounded-full border', isUser ? 'border-border bg-muted' : 'border-accent-rose/30 gradient-ai text-white shadow-sm shadow-accent-rose/25')}>
        {isUser ? <UserRound className="size-3.5" /> : <Sparkles className="size-3.5" />}
      </div>
      <div className={cn('group max-w-[82%] rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed', isUser ? 'border-border/70 bg-muted/30' : 'border-border/70 bg-card shadow-sm')}>
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <>
            <div className="ai-markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
            </div>
            <button
              type="button"
              onClick={() => void copy()}
              className="mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground opacity-0 transition-all hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
              aria-label={copied ? 'Copied' : 'Copy answer'}
            >
              {copied ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// What-if simulator tab — instant math + AI risk analysis
// ---------------------------------------------------------------------------

function SimulatorTab() {
  const { activeBusinessId } = useAuth();
  const [baseline, setBaseline] = useState<BaselinePayload | null>(null);
  const [monthly, setMonthly] = useState<MonthlyPoint[]>([]);
  const [productId, setProductId] = useState('all');
  const [priceChange, setPriceChange] = useState(0);
  const [costChange, setCostChange] = useState(0);
  const [volumeChange, setVolumeChange] = useState(0);
  const [transport, setTransport] = useState(0);
  const [aiNote, setAiNote] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    if (!activeBusinessId) return;
    void apiFetch<BaselinePayload>('/ai/baseline')
      .then(setBaseline)
      .catch(() => setBaseline(null));
    void apiFetch<{ monthly: MonthlyPoint[] }>('/dashboard?range=year')
      .then((r) => setMonthly(r.monthly ?? []))
      .catch(() => setMonthly([]));
  }, [activeBusinessId]);

  // Real sales history from the server — no invented "10 units per product".
  const selected = useMemo(() => {
    const products = baseline?.products ?? [];
    if (productId === 'all') {
      return {
        units: Number(baseline?.totals.units_sold ?? 0),
        revenue: Number(baseline?.totals.revenue ?? 0),
        cogs: Number(baseline?.totals.cogs ?? 0),
      };
    }
    const p = products.find((item) => item.id === productId);
    return {
      units: Number(p?.units_sold ?? 0),
      revenue: Number(p?.revenue ?? 0),
      cogs: Number(p?.cogs ?? 0),
    };
  }, [baseline, productId]);

  const current: SimResult = useMemo(() => {
    const grossProfit = selected.revenue - selected.cogs;
    return {
      units_sold: selected.units,
      revenue: selected.revenue,
      cogs: selected.cogs,
      gross_profit: grossProfit,
      net_margin_pct: selected.revenue > 0 ? (grossProfit / selected.revenue) * 100 : 0,
    };
  }, [selected]);

  const simulated: SimResult = useMemo(() => {
    const newPriceFactor = 1 + priceChange / 100;
    const newCostFactor = 1 + costChange / 100;
    const newVolumeFactor = 1 + volumeChange / 100;
    const revenue = selected.revenue * newPriceFactor * newVolumeFactor;
    const cogs = selected.cogs * newCostFactor * newVolumeFactor;
    const grossProfit = revenue - cogs - transport;
    return {
      units_sold: selected.units * newVolumeFactor,
      revenue,
      cogs,
      gross_profit: grossProfit,
      net_margin_pct: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
    };
  }, [selected, priceChange, costChange, volumeChange, transport]);

  const productName = productId === 'all'
    ? 'Whole store'
    : (baseline?.products.find((p) => p.id === productId)?.name ?? 'Product');

  const askAi = async () => {
    setLoadingAi(true);
    try {
      const res = await apiFetch<{ answer: string }>('/ai/what-if', {
        method: 'POST',
        body: JSON.stringify({
          product_name: productName,
          selling_price_change_pct: priceChange,
          purchase_cost_change_pct: costChange,
          volume_change_pct: volumeChange,
          transport_cost: transport,
          current,
          simulated,
        }),
      });
      setAiNote(res.answer);
      SoundManager.play('aiDone');
    } catch (err) {
      toast.error('AI analysis failed', { description: err instanceof Error ? err.message : '' });
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-border/70">
        <CardHeader className="pb-3"><CardTitle className="text-[15px]">Adjust the scenario</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label>Product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Whole store</SelectItem>
                {(baseline?.products ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {!baseline?.products.length && (
            <p className="rounded-lg border border-border/70 bg-muted/20 p-2.5 text-[11.5px] text-muted-foreground">
              The simulator uses your actual sales history. Add an invoice to see a meaningful baseline.
            </p>
          )}
          <Slider label="Selling price change" value={priceChange} onChange={setPriceChange} min={-50} max={100} suffix="%" />
          <Slider label="Purchase cost change" value={costChange} onChange={setCostChange} min={-50} max={100} suffix="%" />
          <Slider label="Expected volume change" value={volumeChange} onChange={setVolumeChange} min={-50} max={100} suffix="%" />
          <Slider label="Transport cost" value={transport} onChange={setTransport} min={0} max={10000} step={100} suffix="₹" />
          <Button onClick={() => void askAi()} disabled={loadingAi} className="w-full">
            <Sparkles className="size-3.5" /> {loadingAi ? 'Analyzing…' : 'Get AI risk & strategy analysis'}
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card className="border-border/70">
          <CardHeader className="pb-3"><CardTitle className="text-[15px]">Projection</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="py-2">Metric</th><th className="text-right py-2">Current</th><th className="text-right py-2">Simulated</th><th className="text-right py-2">Δ</th>
              </tr></thead>
              <tbody>
                <ProjectionRow label="Units sold" current={current.units_sold.toFixed(1)} simulated={simulated.units_sold.toFixed(1)} delta={simulated.units_sold - current.units_sold} />
                <ProjectionRow label="Revenue" current={inr(current.revenue)} simulated={inr(simulated.revenue)} delta={simulated.revenue - current.revenue} money />
                <ProjectionRow label="COGS" current={inr(current.cogs)} simulated={inr(simulated.cogs)} delta={simulated.cogs - current.cogs} money />
                <ProjectionRow label="Gross profit" current={inr(current.gross_profit)} simulated={inr(simulated.gross_profit)} delta={simulated.gross_profit - current.gross_profit} money />
                <ProjectionRow label="Net margin" current={`${current.net_margin_pct.toFixed(1)}%`} simulated={`${simulated.net_margin_pct.toFixed(1)}%`} delta={simulated.net_margin_pct - current.net_margin_pct} />
              </tbody>
            </table>
          </CardContent>
        </Card>

        {aiNote && (
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-[14px]"><Sparkles className="size-4 text-primary-2" /> AI risk & strategy</CardTitle></CardHeader>
            <CardContent className="ai-markdown text-[12.5px]">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{aiNote}</ReactMarkdown>
            </CardContent>
          </Card>
        )}

        {monthly.length > 0 && (
          <Card className="border-border/70">
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-[14px]"><TrendingUp className="size-4" /> Business memory — monthly net profit</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              {monthly.slice(-6).reverse().map((m) => (
                <div key={m.month} className="flex items-center justify-between text-[12.5px]">
                  <span className="text-muted-foreground">{m.month}</span>
                  <span className={cn('num font-medium', m.netProfit >= 0 ? 'text-success' : 'text-destructive')}>{inr(m.netProfit)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function Slider({ label, value, onChange, min, max, step = 1, suffix }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; suffix: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[12.5px]">
        <Label>{label}</Label>
        <span className="num font-semibold">{suffix === '₹' ? inr(value) : `${value > 0 ? '+' : ''}${value}%`}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer rounded-full accent-[var(--primary)]"
      />
    </div>
  );
}

function ProjectionRow({ label, current, simulated, delta, money }: { label: string; current: string; simulated: string; delta: number; money?: boolean }) {
  return (
    <tr className="border-b border-border/60 last:border-0">
      <td className="py-2 text-muted-foreground">{label}</td>
      <td className="py-2 text-right font-mono">{current}</td>
      <td className="py-2 text-right font-mono font-semibold">{simulated}</td>
      <td className={cn('py-2 text-right font-mono text-[12px]', delta >= 0 ? 'text-success' : 'text-destructive')}>
        {delta > 0 ? '+' : ''}{money ? inr(delta) : delta.toFixed(1)}
      </td>
    </tr>
  );
}
