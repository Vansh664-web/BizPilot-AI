import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, DollarSign, Banknote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/layout/page-header';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { inr } from '@/lib/format';
import { toast } from '@/components/ui/sonner';

interface Contact {
  id: string;
  type: 'customer' | 'supplier';
  name: string;
  phone: string | null;
  gstin: string | null;
  credit_limit: number;
  balance_value: number;
  receivable: number;
  payable: number;
  oldest_days: number;
}

export function CrmPage() {
  const { activeBusinessId } = useAuth();
  const [tab, setTab] = useState<'customers' | 'suppliers'>('customers');
  const [customers, setCustomers] = useState<Contact[]>([]);
  const [suppliers, setSuppliers] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [settle, setSettle] = useState<Contact | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, s] = await Promise.all([
        apiFetch<{ data: Contact[] }>('/contacts?type=customer').catch(() => ({ data: [] as Contact[] })),
        apiFetch<{ data: Contact[] }>('/contacts?type=supplier').catch(() => ({ data: [] as Contact[] })),
      ]);
      setCustomers(c.data ?? []);
      setSuppliers(s.data ?? []);
    } catch (err) {
      toast.error('Failed to load contacts', { description: err instanceof Error ? err.message : '' });
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId]);

  useEffect(() => { if (activeBusinessId) void load(); }, [load, activeBusinessId]);

  const list = tab === 'customers' ? customers : suppliers;
  const sorted = useMemo(() => [...list].sort((a, b) => Number(b.receivable - a.receivable)), [list]);

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="CRM & Payments" title="Customers & Suppliers" description="Business volume, paid totals, and outstanding balances, with a settle-payment modal." />

      <div className="flex gap-1 rounded-lg border border-border/70 bg-muted/30 p-1">
        {(['customers', 'suppliers'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${tab === t ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            {t === 'customers' ? 'Customers' : 'Suppliers'}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <BalanceCard label="Total volume" icon={DollarSign} value={inr(sorted.reduce((a, c) => a + c.balance_value, 0))} />
        <BalanceCard label="Total receivables" icon={CheckCircle2} value={inr(sorted.reduce((a, c) => a + c.receivable, 0))} />
        <BalanceCard label="Overdue" icon={Banknote} value={inr(sorted.reduce((a, c) => a + c.receivable, 0))} />
      </div>

      <Card className="border-border/70">
        <CardHeader className="flex-row items-center justify-between pb-3"><CardTitle className="text-[15px]">{tab === 'customers' ? 'Customers' : 'Suppliers'}</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>GSTIN</TableHead>
                <TableHead className="text-right">Volume</TableHead><TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Outstanding</TableHead><TableHead className="text-right">Oldest</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={8} className="text-center text-[12px] text-muted-foreground">Loading…</TableCell></TableRow>}
              {!loading && sorted.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-[12px] text-muted-foreground">No records yet.</TableCell></TableRow>}
              {!loading && sorted.map((c) => (
                <TableRow key={c.id} className="hover:bg-muted/40">
                  <TableCell className="text-[12.5px] font-medium">{c.name}</TableCell>
                  <TableCell className="text-[12px] text-muted-foreground">{c.phone ?? '—'}</TableCell>
                  <TableCell className="font-mono text-[11px] text-muted-foreground">{c.gstin ?? '—'}</TableCell>
                  <TableCell className="text-right font-mono text-[12px]">{inr(c.balance_value)}</TableCell>
                  <TableCell className="text-right font-mono text-[12px] text-emerald-600 dark:text-emerald-400">{inr(c.receivable - c.payable * 0)}</TableCell>
                  <TableCell className="text-right font-mono text-[12.5px]">{inr(c.receivable)}</TableCell>
                  <TableCell className="text-right text-[11.5px] text-muted-foreground">{c.oldest_days > 0 ? `${c.oldest_days}d` : '—'}</TableCell>
                  <TableCell className="text-right">
                    {c.receivable > 0.01 ? <Button size="sm" variant="outline" onClick={() => setSettle(c)}>Settle</Button> : <span className="text-[11.5px] text-muted-foreground">—</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <SettleModal contact={settle} onClose={() => setSettle(null)} onSettled={() => void load()} />
    </div>
  );
}

function BalanceCard({ label, icon: Icon, value }: { label: string; icon: typeof DollarSign; value: string }) {
  return (
    <Card className="border-border/70">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
          <Icon className="size-4 text-muted-foreground" />
        </div>
        <p className="num mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      </CardContent>
    </Card>
  );
}

function SettleModal({ contact, onClose, onSettled }: { contact: Contact | null; onClose: () => void; onSettled: () => void }) {
  const [amount, setAmount] = useState('0');
  const [mode, setMode] = useState('cash');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!contact) { setAmount('0'); setNote(''); } }, [contact]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!contact || !Number(amount) || Number(amount) <= 0) return;
    setSaving(true);
    try {
      await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({
          contact_id: contact.id,
          kind: contact.type === 'supplier' ? 'payment' : 'receipt',
          amount: Number(amount),
          mode,
          notes: note.trim() || null,
        }),
      });
      toast.success('Payment recorded');
      setAmount('0');
      onSettled();
      onClose();
    } catch (err) {
      toast.error('Could not record payment', { description: err instanceof Error ? err.message : '' });
    } finally {
      setSaving(false);
    }
  }

  if (!contact) return null;

  return (
    <Dialog open={contact !== null} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{contact.type === 'supplier' ? 'Pay the supplier' : 'Receive from customer'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">Contact</p>
            <p className="mt-0.5 text-sm font-medium">{contact.name}</p>
            <p className="text-[12.5px] text-muted-foreground">Outstanding: {inr(contact.receivable)}</p>
          </div>
          <div className="space-y-1.5">
            <Label>Amount (₹)</Label>
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min={0} step="0.01" />
          </div>
          <div className="space-y-1.5">
            <Label>Mode</Label>
            <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm">
              {['cash', 'upi', 'bank', 'cheque', 'card', 'credit'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Reference (optional)</Label>
            <Input placeholder="bank ref, upi id…" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving || Number(amount) <= 0 || Number(amount) > contact.receivable + 0.01}>
              {saving ? 'Recording…' : 'Record payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
