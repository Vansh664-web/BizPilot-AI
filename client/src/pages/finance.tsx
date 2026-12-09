import { useCallback, useEffect, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { BarChart3, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

import { PageHeader } from '@/components/layout/page-header';
import { apiFetch } from '@/lib/api';
import { inr, round2 } from '@/lib/format';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/hooks/use-auth';

interface ExpenseRow {
  id: string;
  category: string;
  amount: number;
  vendor: string | null;
  expense_date: string;
  payment_mode: string;
  notes: string | null;
}

interface ProfitAndLoss {
  grossSales: number;
  cogs: number;
  grossProfit: number;
  operatingExpenses: number;
  freightIn: number;
  netProfit: number;
  marginPct: number;
}

interface OpenBill {
  type: 'sale' | 'purchase';
  due_date: string | null;
  balance: number;
  status: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  transport: 'Transportation',
  freight: 'Freight',
  electricity: 'Electricity',
  salary: 'Wages',
  salaries: 'Wages',
  rent: 'Rent',
  packaging: 'Packaging',
  utilities: 'Utilities',
  misc: 'Maintenance/Other',
  maintenance: 'Maintenance',
  marketing: 'Marketing',
  raw_material: 'Raw Material',
  other: 'Other',
};

export function FinancePage() {
  const { activeBusinessId } = useAuth();
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [pl, setPl] = useState<ProfitAndLoss | null>(null);
  const [openBills, setOpenBills] = useState<OpenBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');

  const load = useCallback(async () => {
    try {
      const [e, p, t] = await Promise.all([
        apiFetch<{ data: ExpenseRow[] }>('/expenses'),
        apiFetch<ProfitAndLoss>('/expenses/finance'),
        apiFetch<{ data: OpenBill[] }>('/transactions?type=all&limit=200').catch(() => ({ data: [] as OpenBill[] })),
      ]);
      setExpenses(e.data ?? []);
      setPl(p);
      setOpenBills(t.data ?? []);
    } catch (err) {
      toast.error('Failed to load financial data', { description: err instanceof Error ? err.message : '' });
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId]);

  useEffect(() => { if (activeBusinessId) void load(); }, [load, activeBusinessId]);

  const copyForSheets = async () => {
    if (!pl) return;
    const rows: Array<[string, string | number]> = [
      ['Metric', 'Value'],
      ['Gross Sales', pl.grossSales],
      ['COGS', pl.cogs],
      ['Gross Profit', pl.grossProfit],
      ['Operating Expenses', pl.operatingExpenses],
      ['Freight In', pl.freightIn],
      ['Net Profit', pl.netProfit],
      ['Gross Margin %', Number((pl.grossSales > 0 ? (pl.grossProfit / pl.grossSales) * 100 : 0).toFixed(2))],
      ['Net Margin %', Number(pl.marginPct.toFixed(2))],
    ];
    for (const e of expenses) {
      rows.push([`Expense: ${CATEGORY_LABELS[e.category] ?? e.category} — ${e.vendor ?? e.notes ?? 'misc'}`, e.amount]);
    }
    const text = rows.map((r) => r.join('\t')).join('\n');
    await navigator.clipboard.writeText(text);
    toast.success('Copied for Sheets');
  };

  const shownExpenses = categoryFilter ? expenses.filter((e) => e.category === categoryFilter) : expenses;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Finance"
        title="Finance & Expenses"
        description="Operating expenses by category and the full P&L from gross sales to net profit."
        actions={
          <Button variant="outline" size="sm" onClick={() => void copyForSheets()} disabled={!pl}>
            <Copy className="size-3.5" /> Copy for Sheets
          </Button>
        }
      />
      <LogExpenseForm onSaved={load} />
      {loading && !pl ? (
        <Card className="border-border/70">
          <CardContent className="space-y-2 p-5">
            <Skeleton className="h-4 w-40" />
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-7 w-full rounded" />)}
          </CardContent>
        </Card>
      ) : (
        pl && <ProfitLossCard pl={pl} />
      )}
      <CashflowCard bills={openBills} />
      <div className="flex items-center justify-end">
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="h-8 w-[180px] text-xs">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {Object.keys(CATEGORY_LABELS).map((c) => (
              <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <CategoryDonut data={shownExpenses} loading={loading} />
      <ExpenseTable data={shownExpenses} loading={loading} />
    </div>
  );
}

function LogExpenseForm({ onSaved }: { onSaved: () => Promise<void> | void }) {
  const [vendor, setVendor] = useState('');
  const [category, setCategory] = useState('transport');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountValue = round2(amount);
    if (amountValue <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await apiFetch('/expenses', {
        method: 'POST',
        body: JSON.stringify({
          vendor: vendor.trim() || null,
          category,
          amount: amountValue,
          expense_date: expenseDate,
          description: description.trim() || null,
        }),
      });
      toast.success('Expense logged');
      setVendor(''); setAmount(''); setDescription('');
      await onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save expense';
      setError(msg);
      toast.error('Could not log expense', { description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-center justify-between pb-3"><CardTitle className="text-[15px]">Log expense</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1.2fr_120px_120px]">
          <div className="space-y-1.5 sm:col-span-1">
            <Label>Vendor / Description</Label>
            <Input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="e.g. Metro Transport" />
          </div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Amount (₹)</Label>
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          </div>
          <div className="space-y-1.5 sm:col-span-1">
            <Label>On date</Label>
            <Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Notes (optional)</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Meter deposit for lorry." />
          </div>
          {error && <p className="col-span-2 text-[12px] text-destructive">{error}</p>}
          <div className="col-span-2">
            <Button type="submit" className="w-full sm:w-auto" disabled={submitting || round2(amount) <= 0}>{submitting ? 'Saving…' : 'Log expense'}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function CashflowCard({ bills }: { bills: OpenBill[] }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDate = (b: OpenBill) => (b.due_date ? new Date(`${b.due_date}T00:00:00`) : null);
  const overdue = (kind: OpenBill['type']) =>
    round2(
      bills
        .filter((b) => {
          const due = dueDate(b);
          return b.type === kind && b.balance > 0.01 && due !== null && due.getTime() < today.getTime();
        })
        .reduce((a, b) => a + b.balance, 0),
    );
  const windowSum = (kind: OpenBill['type'], days: number) =>
    round2(
      bills
        .filter((b) => {
          const due = dueDate(b);
          if (b.type !== kind || b.balance <= 0.01 || due === null) return false;
          const diff = (due.getTime() - today.getTime()) / 86_400_000;
          return diff >= 0 && diff <= days;
        })
        .reduce((a, b) => a + b.balance, 0),
    );
  const rows = [7, 30].map((days) => {
    const inflow = windowSum('sale', days);
    const outflow = windowSum('purchase', days);
    return { label: `Next ${days} days`, inflow, outflow, net: round2(inflow - outflow) };
  });
  const overdueIn = overdue('sale');
  const overdueOut = overdue('purchase');

  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="text-[15px]">Cashflow outlook</CardTitle>
        <p className="text-[12px] text-muted-foreground">Unpaid invoices &amp; bills due in each window</p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-[1.1fr_1fr_1fr_1fr] gap-2 border-b border-border/60 pb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          <span>Window</span>
          <span className="text-right">Expected in</span>
          <span className="text-right">Expected out</span>
          <span className="text-right">Net</span>
        </div>
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[1.1fr_1fr_1fr_1fr] gap-2 border-b border-border/40 py-2 text-[13px] last:border-0">
            <span className="text-muted-foreground">{r.label}</span>
            <span className="num text-right text-success">{inr(r.inflow)}</span>
            <span className="num text-right text-destructive">{inr(r.outflow)}</span>
            <span className={`num text-right font-semibold ${r.net >= 0 ? 'text-success' : 'text-destructive'}`}>{inr(r.net)}</span>
          </div>
        ))}
        <p className="pt-2 text-[11.5px] text-muted-foreground">
          Overdue: {inr(overdueIn)} to collect · {inr(overdueOut)} to pay — collectible any time, not counted in the windows above.
          Figures come from open invoice and bill due dates.
        </p>
      </CardContent>
    </Card>
  );
}

function ProfitLossCard({ pl }: { pl: ProfitAndLoss }) {
  const rows = [
    { label: 'Gross Sales', value: pl.grossSales, tone: 'text-foreground' },
    { label: 'COGS', value: pl.cogs, tone: 'text-muted-foreground' },
    { label: 'Gross Profit', value: pl.grossProfit, tone: 'text-success' },
    { label: 'Operating Expenses', value: pl.operatingExpenses, tone: 'text-destructive' },
    { label: 'Freight In (capitalised)', value: pl.freightIn, tone: 'text-muted-foreground' },
    { label: 'Net Profit', value: pl.netProfit, tone: 'text-success', bold: true },
  ];
  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="text-[15px]">Profit & Loss · all records to date — <span className="num">{inr(pl.grossSales)}</span> sales</CardTitle>
        <p className="text-[12px] font-semibold text-success">Gross margin {(pl.grossSales > 0 ? (pl.grossProfit / pl.grossSales) * 100 : 0).toFixed(2)}% · Net margin {pl.marginPct.toFixed(2)}%</p>
      </CardHeader>
      <CardContent>
        <TableSimple rows={rows} />
      </CardContent>
    </Card>
  );
}

function TableSimple({ rows }: { rows: Array<{ label: string; value: number; tone: string; bold?: boolean }> }) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-b border-border/60 last:border-0">
            <td className="py-2 text-muted-foreground">{r.label}</td>
            <td className={`py-2 text-right num font-semibold ${r.tone} ${r.bold ? 'text-2xl' : 'text-[13px]'}`}>{inr(r.value)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CategoryDonut({ data, loading }: { data: ExpenseRow[]; loading: boolean }) {
  const byCategory = new Map<string, number>();
  for (const e of data) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + Number(e.amount));
  const chartData = [...byCategory.entries()].map(([category, value]) => ({ category: CATEGORY_LABELS[category] ?? category, value: round2(value) }));
  const chartColors = [
    'var(--color-chart-1)',
    'var(--color-chart-2)',
    'var(--color-chart-3)',
    'var(--color-chart-4)',
    'var(--color-chart-5)',
    'var(--color-warning)',
  ];
  if (loading) {
    return (
      <Card>
        <CardHeader className="pb-3"><Skeleton className="h-4 w-36" /></CardHeader>
        <CardContent><Skeleton className="h-[220px] w-full rounded-lg" /></CardContent>
      </Card>
    );
  }
  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-[15px]">Expense Breakdown</CardTitle></CardHeader>
        <CardContent className="flex h-44 flex-col items-center justify-center gap-2 text-center">
          <BarChart3 className="size-8 text-muted-foreground/40" />
          <p className="text-[12.5px] text-muted-foreground">Log an expense to see where your money goes.</p>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-[15px]">Expense Breakdown</CardTitle></CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie data={chartData} dataKey="value" nameKey="category" cx="50%" cy="50%" outerRadius="75%" innerRadius="45%" stroke="var(--color-background)" strokeWidth={2} label fontSize={11}>
              {chartData.map((_, i) => (
                <Cell key={i} fill={chartColors[i % chartColors.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend verticalAlign="bottom" align="center" wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function ExpenseTable({ data, loading }: { data: ExpenseRow[]; loading: boolean }) {
  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="text-[15px]">Expenses</CardTitle>
        <p className="text-[11.5px] text-muted-foreground">Newest first — {data.length} entries</p>
      </CardHeader>
      <CardContent>
        {loading && (
          <div className="space-y-2 py-2" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full rounded" />)}
          </div>
        )}
        {!loading && data.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <BarChart3 className="size-6 text-muted-foreground/50" />
            <p className="text-sm font-medium text-muted-foreground">No expenses yet</p>
            <p className="text-[12px] text-muted-foreground">Log your first one in the form above to start the P&L.</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => document.querySelector<HTMLInputElement>('form input')?.focus()}
            >
              Log an expense
            </Button>
          </div>
        )}
        {!loading && data.length > 0 && (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr className="border-b border-border/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <th className="py-2">Date</th><th className="py-2 pl-2">Category</th><th className="py-2 pl-2">Vendor</th><th className="text-right py-2 pl-2">Amount</th>
            </tr></thead>
            <tbody>
              {data.map((e) => (
                <tr key={e.id} className="border-b border-border/60 last:border-0">
                  <td className="py-2 text-[12px] text-muted-foreground">{e.expense_date}</td>
                  <td className="py-2 pl-2">{CATEGORY_LABELS[e.category] ?? e.category}</td>
                  <td className="py-2 pl-2">{e.vendor ?? e.notes ?? '—'}</td>
                  <td className="py-2 pl-2 text-right font-mono text-[12.5px]">{inr(Number(e.amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
