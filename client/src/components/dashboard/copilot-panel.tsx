import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowUp,
  BarChart3,
  FileText,
  PanelRightClose,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
}

const PROMPTS = [
  'What is the weather in Delhi?',
  'Hello — what can you do?',
  'Where are we losing margin this month?',
  'Which clients need a reminder today?',
];

export function CopilotPanel({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [context, setContext] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await apiFetch<{ data: ChatMessage[] }>('/ai/history');
      setMessages(res.data ?? []);
    } catch {
      setMessages([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;
    const message = context ? `[${context}] ${question}` : question;
    setInput('');
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { id: `temp-${Date.now()}`, role: 'user', content: message, created_at: new Date().toISOString() },
    ]);
    try {
      await apiFetch('/ai/chat', { method: 'POST', body: JSON.stringify({ message: message }) });
      await loadHistory();
    } catch {
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
      setContext(null);
    }
  };

  return (
    <aside className="flex h-full min-h-[520px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="grid size-8 place-items-center rounded-xl bg-accent-rose-soft text-accent-rose-hover">
          <Sparkles className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold">BizPilot Copilot</p>
          <p className="text-[10.5px] text-muted-foreground">Business answers + weather, coding, advice &amp; more</p>
        </div>
        <Button variant="ghost" size="icon" className="size-8 rounded-full" onClick={onClose} aria-label="Collapse copilot">
          <PanelRightClose className="size-4" />
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-border px-3 py-2.5">
        {[
          { label: 'Attach Report', icon: FileText, value: 'Report', question: 'Analyze the current dashboard report. Give me a short summary of revenue, profit, stock and receivables.' },
          { label: 'Analyze Chart', icon: BarChart3, value: 'Chart', question: 'Analyze the finance chart on the dashboard. Explain the trend and what I should watch.' },
          { label: 'Client Audit', icon: Users, value: 'Client audit', question: 'Audit the top clients and receivables on the dashboard. Who owes me the most and what should I do?' },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={loading}
            onClick={() => {
              setContext(item.value);
              void ask(item.question);
            }}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
              context === item.value
                ? 'border-primary-2/40 bg-primary/15 text-primary-2'
                : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            <item.icon className="size-3" /> {item.label}
          </button>
        ))}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
        {historyLoading && (
          <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-14 w-4/5 rounded-xl" />)}</div>
        )}
        {!historyLoading && messages.length === 0 && (
          <div className="rounded-xl border border-accent-rose/20 bg-accent-rose-soft/60 p-3">
            <p className="text-[12px] font-semibold text-accent-rose-hover">Good morning 👋</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
              Ask me anything — business or general. I can help with your dashboards, weather, stock, dues, coding, writing and advice.
            </p>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn('flex', m.role === 'user' && 'justify-end')}>
            <div
              className={cn(
                'max-w-[88%] rounded-xl border px-3 py-2 text-[12px] leading-relaxed',
                m.role === 'user'
                  ? 'border-primary/25 bg-primary/10 text-foreground'
                  : 'border-border bg-muted/25',
              )}
            >
              {m.role === 'user' ? (
                <p className="whitespace-pre-wrap">{m.content}</p>
              ) : (
                <div className="ai-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown></div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <p className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
            <span className="size-1.5 animate-pulse rounded-full bg-accent-rose" /> Thinking…
          </p>
        )}
      </div>

      <div className="border-t border-border p-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void ask(p)}
              className="rounded-full border border-border px-2 py-1 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              {p}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); void ask(input); }}
          className="flex items-center gap-2 rounded-xl border border-border bg-background/60 p-1.5"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything…"
            className="h-8 border-0 bg-transparent px-2 text-[12px] shadow-none focus-visible:ring-0"
          />
          <Button type="submit" size="icon" className="size-8 shrink-0 rounded-lg" disabled={loading || !input.trim()}>
            <ArrowUp className="size-4" />
          </Button>
        </form>
      </div>
    </aside>
  );
}
