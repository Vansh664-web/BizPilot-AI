import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, DollarSign, Banknote, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/layout/page-header';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { inr, round2 } from '@/lib/format';
import { toast } from '@/components/ui/sonner';

interface Contact {
  id: string;
  type: 'customer' | 'supplier';
  name: string;
  phone: string | null;
  gstin: string | null;
  credit_limit: number;
  balance_value: number;
  paid: number;
  receivable: number;
  payable: number;
  outstanding: number;
  oldest_days: number;
}

const emptyForm = {
  name: '',
  phone: '',
  email: '',
  gstin: '',
  state: '',
};

export function CrmPage() {
  const { activeBusinessId } = useAuth();
  const [tab, setTab] = useState<'customers' | 'suppliers'>('customers');
  const [customers, setCustomers] = useState<Contact[]>([]);
  const [suppliers, setSuppliers] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [settle, setSettle] = useState<Contact | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, s] = await Promise.all([
        apiFetch<{ data: Contact[] }>('/contacts?type=customer'),
        apiFetch<{ data: Contact[] }>('/contacts?type=supplier'),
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
  const sorted = useMemo(
    () => [...list].sort((a, b) => Number(b.outstanding - a.outstanding)),
    [list],
  );
  const totals = useMemo(
    () => ({
      volume: round2(sorted.reduce((a, c) => a + Number(c.balance_value ?? 0), 0)),
      outstanding: round2(sorted.reduce((a, c) => a + Number(c.outstanding ?? 0), 0)),
      overdue: round2(
        sorted.filter((c) => Number(c.oldest_days ?? 0) > 0).reduce((a, c) => a + Number(c.outstanding ?? 0), 0),
      ),
    }),
    [sorted],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="CRM & Payments"
        title="Customers & Suppliers"
        description="Party wise business volume, collections and pending balances — settle dues FIFO in one click."
        actions={
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="size-3.5" />
            Add {tab === 'customers' ? 'customer' : 'supplier'}
          </Button>
        }
      />

      <div className="flex gap-1 rounded-lg border border-border/70 bg-muted/30 p-1">
        {(['customers', 'suppliers'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${tab === t ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            {t === 'customers' ? 'Customers' : 'Suppliers'}
          </button>
        ))}
      </div>

      {loading ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <Card><CardContent className="space-y-2 p-5">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-9 w-full rounded" />)}
          </CardContent></Card>
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <BalanceCard label={tab === 'customers' ? 'Sales volume' : 'Purchase volume'} icon={DollarSign} value={inr(totals.volume)} />
            <BalanceCard label={tab === 'customers' ? 'Receivables' : 'Payables'} icon={CheckCircle2} value={inr(totals.outstanding)} />
            <BalanceCard label="Overdue" icon={Banknote} value={inr(totals.overdue)} />
          </div>

          <Card className="border-border/70">
            <CardHeader className="flex-row items-center justify-between pb-3">
              <CardTitle className="text-[15px]">{tab === 'customers' ? 'Customers' : 'Suppliers'}</CardTitle>
              <span className="text-[12px] text-muted-foreground">{sorted.length} records</span>
            </CardHeader>
            <CardContent>
              {sorted.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <div className="grid size-10 place-items-center rounded-xl border border-border bg-muted/30">
                    <CheckCircle2 className="size-5 text-muted-foreground/50" />
                  </div>
                  <p className="mt-2 text-sm font-medium text-muted-foreground">
                    No {tab} yet
                  </p>
                  <p className="text-[12px] text-muted-foreground">Add one now, then attach it to invoices and bills.</p>
                  <Button size="sm" className="mt-3" onClick={() => setAddOpen(true)}>
                    <Plus className="size-3.5" />
                    Add {tab === 'customers' ? 'customer' : 'supplier'}
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>GSTIN</TableHead>
                      <TableHead className="text-right">Volume</TableHead><TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead><TableHead className="text-right">Oldest</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sorted.map((c) => (
                      <TableRow key={c.id} className="hover:bg-muted/40">
                        <TableCell className="text-[12.5px] font-medium">{c.name}</TableCell>
                        <TableCell className="text-[12px] text-muted-foreground">{c.phone ?? '—'}</TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">{c.gstin ?? '—'}</TableCell>
                        <TableCell className="text-right font-mono text-[12px]">{inr(c.balance_value)}</TableCell>
                        <TableCell className="text-right font-mono text-[12px] text-emerald-600 dark:text-emerald-400">{inr(c.paid)}</TableCell>
                        <TableCell className="text-right font-mono text-[12.5px]">{inr(c.outstanding)}</TableCell>
                        <TableCell className="text-right text-[11.5px] text-muted-foreground">
                          {c.oldest_days > 0 ? `${c.oldest_days}d` : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          {c.outstanding > 0.01 ? (
                            <Button size="sm" variant="outline" onClick={() => setSettle(c)}>Settle</Button>
                          ) : (
                            <span className="text-[11.5px] text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <SettleModal contact={settle} onClose={() => setSettle(null)} onSettled={() => void load()} />
      <AddContactDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        type={tab === 'customers' ? 'customer' : 'supplier'}
        onAdded={() => { void load(); }}
      />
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

function AddContactDialog({
  open,
  onOpenChange,
  type,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  type: 'customer' | 'supplier';
  onAdded: () => void;
}) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (open) { setForm(emptyForm); setError(''); } }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      setError('Enter a name with at least 2 characters.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await apiFetch('/contacts', {
        method: 'POST',
        body: JSON.stringify({
          type,
          name: form.name.trim(),
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
          gstin: form.gstin.trim() || null,
          state: form.state.trim() || null,
        }),
      });
      toast.success(`${type === 'customer' ? 'Customer' : 'Supplier'} added`);
      onOpenChange(false);
      onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add contact');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add {type}</DialogTitle>
          <DialogDescription>Contacts are private to the selected business.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="contact-name">Name *</Label>
            <Input id="contact-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoFocus />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contact-phone">Phone</Label>
              <Input id="contact-phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-gstin">GSTIN</Label>
              <Input id="contact-gstin" value={form.gstin} onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-email">Email</Label>
              <Input id="contact-email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-state">State</Label>
              <Input id="contact-state" value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))} />
            </div>
          </div>
          {error && <p className="text-[12px] text-rose-600 dark:text-rose-400">{error}</p>}
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : `Add ${type}`}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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
    if (!contact || round2(amount) <= 0) return;
    setSaving(true);
    try {
      const today = new Date();
      await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({
          contact_id: contact.id,
          kind: contact.type === 'supplier' ? 'payment' : 'receipt',
          amount: round2(amount),
          mode,
          reference: note.trim() || null,
          paid_on: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
        }),
      });
      toast.success('Payment recorded against the oldest bills');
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
  const outstanding = Number(contact.outstanding ?? 0);
  const amountValue = round2(amount);

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{contact.type === 'supplier' ? 'Pay the supplier' : 'Receive from customer'}</DialogTitle>
          <DialogDescription>Oldest bills are settled first. The rest stays pending.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">Contact</p>
            <p className="mt-0.5 text-sm font-medium">{contact.name}</p>
            <p className="text-[12.5px] text-muted-foreground">Outstanding: {inr(outstanding)}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settle-amount">Amount (₹)</Label>
            <Input id="settle-amount" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min={0} step="0.01" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settle-mode">Mode</Label>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger id="settle-mode"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['cash', 'upi', 'bank', 'cheque', 'card', 'credit'].map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settle-ref">Reference (optional)</Label>
            <Input id="settle-ref" placeholder="bank ref, UPI id…" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving || amountValue <= 0 || amountValue > outstanding + 0.01}>
              {saving ? 'Recording…' : 'Record payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
