import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/components/ui/sonner';
import { apiFetch } from '@/lib/api';
import { isValidEmail, normalizeEmail } from '@/lib/email';
import { formatDate, inr, inrCompact, round2 } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Client {
  id: string;
  type: 'customer' | 'supplier';
  name: string;
  company_name?: string | null;
  category?: string;
  phone: string | null;
  whatsapp?: string | null;
  email: string | null;
  gstin: string | null;
  state: string | null;
  address?: string | null;
  credit_limit: number;
  payment_terms?: string;
  balance_value: number;
  paid: number;
  receivable: number;
  payable: number;
  outstanding: number;
  oldest_days: number;
  last_order_date?: string | null;
  total_lifetime_value?: number;
}

interface ProfileLineItem {
  product_name: string;
  qty: number;
  rate: number;
  taxable_value: number;
  line_total: number;
  gst_rate?: number;
}
interface ProfileDoc {
  id: string;
  invoice_no?: string;
  bill_no?: string;
  date: string;
  due_date?: string | null;
  subtotal?: number;
  taxable_total?: number;
  tax_total?: number;
  total: number;
  amount_paid: number;
  balance: number;
  status: string;
  items: ProfileLineItem[];
  itemCount: number;
}
interface ProfileSku {
  name: string;
  qty: number;
  revenue: number;
  orders: number;
  avgOrderValue: number;
}
interface Profile {
  contact: Client;
  history: ProfileDoc[];
  ledger: Array<Record<string, any>>;
  favoriteSkus: ProfileSku[];
  allProducts: ProfileSku[];
  averageOrderValue: number;
  lifetimeValue: number;
  lastOrderDate: string | null;
  churnRisk: 'low' | 'medium' | 'high';
  daysSinceLastOrder: number | null;
  averageDaysLate: number | null;
  paymentsAnalyzed: number;
  onTimePayments: number;
  overdueDocuments: number;
  oldestOverdueDays: number;
}

export function ClientsPage({ contactType = 'customer' }: { contactType?: 'customer' | 'supplier' }) {
  const isSupplier = contactType === 'supplier';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('name-asc');
  const [selected, setSelected] = useState<Client | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [settle, setSettle] = useState<Client | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: Client[] }>(`/contacts?type=${contactType}`);
      setClients(res.data ?? []);
    } catch (err) {
      toast.error(isSupplier ? 'Could not load suppliers' : 'Could not load clients', { description: err instanceof Error ? err.message : '' });
    } finally {
      setLoading(false);
    }
  }, [contactType, isSupplier]);

  useEffect(() => { void load(); }, [load]);

  // Deep link: /app/clients?client=<id> opens that client's full profile.
  useEffect(() => {
    const id = searchParams.get('client');
    if (!id || !clients.length) return;
    const target = clients.find((c) => c.id === id);
    if (target && !selected) void openProfile(target);
  }, [searchParams, clients, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const openProfile = async (client: Client) => {
    setSelected(client);
    setProfile(null);
    setProfileLoading(true);
    try {
      const res = await apiFetch<Profile>(`/contacts/${client.id}`);
      setProfile(res);
    } catch (err) {
      toast.error('Could not load client profile', { description: err instanceof Error ? err.message : '' });
    } finally {
      setProfileLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = clients
      .filter((c) => category === 'all' || c.category === category)
      .filter((c) => !q || `${c.name} ${c.company_name ?? ''} ${c.phone ?? ''} ${c.whatsapp ?? ''} ${c.email ?? ''} ${c.gstin ?? ''}`.toLowerCase().includes(q));

    const byName = (a: Client, b: Client) =>
      String(a.name ?? '').localeCompare(String(b.name ?? ''), 'en-IN', { sensitivity: 'base' });
    switch (sort) {
      case 'name-desc':
        return rows.sort((a, b) => -byName(a, b));
      case 'outstanding-asc':
        return rows.sort((a, b) => Number(a.outstanding ?? 0) - Number(b.outstanding ?? 0));
      case 'outstanding-desc':
        return rows.sort((a, b) => Number(b.outstanding ?? 0) - Number(a.outstanding ?? 0));
      case 'lifetime-desc':
        return rows.sort((a, b) => Number(b.total_lifetime_value ?? b.balance_value ?? 0) - Number(a.total_lifetime_value ?? a.balance_value ?? 0));
      default:
        return rows.sort(byName); // A → Z by default
    }
  }, [clients, search, category, sort]);

  const stats = useMemo(() => ({
    total: clients.length,
    receivables: round2(clients.reduce((a, c) => a + Number(c.outstanding ?? 0), 0)),
    lifetime: round2(clients.reduce((a, c) => a + Number(c.total_lifetime_value ?? c.balance_value ?? 0), 0)),
    atRisk: clients.filter((c) => c.oldest_days > 30).length,
  }), [clients]);

  if (selected) {
    return (
      <ClientProfile
        client={selected}
        profile={profile}
        loading={profileLoading}
        isSupplier={isSupplier}
        onBack={() => { setSelected(null); setProfile(null); }}
        onSettle={() => setSettle(selected)}
        onReminder={() => navigate(`/app/automations?flow=reminders&client=${encodeURIComponent(selected.name)}`)}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-success">
            {isSupplier ? 'Payables intelligence' : 'Relationship intelligence'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">
            {isSupplier ? 'Suppliers & Payables' : 'Clients & Receivables'}
          </h1>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            {isSupplier
              ? 'Every supplier, purchase value and what your business owes.'
              : 'Every client, their lifetime value and who needs a follow-up.'}
          </p>
        </div>
        <Button size="sm" className="rounded-full" onClick={() => setAddOpen(true)}>
          <Plus className="size-4" /> {isSupplier ? 'Add supplier' : 'Add client'}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={isSupplier ? 'Active suppliers' : 'Active clients'} value={String(stats.total)} icon={Building2} />
        <StatCard label={isSupplier ? 'Total payables' : 'Total receivables'} value={inr(stats.receivables)} icon={Wallet} tone="warning" />
        <StatCard label={isSupplier ? 'Lifetime purchases' : 'Lifetime value'} value={inrCompact(stats.lifetime)} icon={CheckCircle2} tone="success" />
        <StatCard label={isSupplier ? 'Overdue payables' : 'Churn risk'} value={String(stats.atRisk)} icon={ShieldAlert} tone="danger" />
      </div>

      <Card className="exec-card overflow-hidden">
        <CardHeader className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-[14px]">{isSupplier ? 'Supplier directory' : 'Client directory'}</CardTitle>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {loading
                  ? 'Loading…'
                  : `${filtered.length} of ${clients.length} ${isSupplier ? 'suppliers' : 'clients'} · ${
                      {
                        'name-asc': 'A → Z',
                        'name-desc': 'Z → A',
                        'outstanding-asc': 'dues low → high',
                        'outstanding-desc': 'dues high → low',
                        'lifetime-desc': 'top lifetime value',
                      }[sort] ?? ''
                    }`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 pl-9 pr-9 text-[12px]"
                placeholder="Search by name, company, phone, email or GSTIN…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-9 w-[150px] text-[12px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {['Wholesaler', 'Retailer', 'Distributor', 'Direct'].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-9 w-[170px] text-[12px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name-asc">Name A → Z</SelectItem>
                <SelectItem value="name-desc">Name Z → A</SelectItem>
                <SelectItem value="outstanding-asc">Outstanding low → high</SelectItem>
                <SelectItem value="outstanding-desc">Outstanding high → low</SelectItem>
                <SelectItem value="lifetime-desc">Lifetime value</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full rounded" />)}</div>
          ) : (
            <div className="overflow-x-auto">
              <Table stickyFirstColumn>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isSupplier ? 'Supplier' : 'Client'}</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead className="text-right">Lifetime value</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead>Health</TableHead>
                    <TableHead className="w-8" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => (
                    <TableRow key={c.id} className="cursor-pointer hover:bg-muted/40" onClick={() => void openProfile(c)}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-[10px] font-bold text-primary-2">{c.name.slice(0, 2).toUpperCase()}</span>
                          <div>
                            <p className="text-[12.5px] font-medium">{c.name}</p>
                            <p className="text-[10.5px] text-muted-foreground">{c.company_name || c.gstin || '—'}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><Badge variant="outline">{c.category ?? 'Retailer'}</Badge></TableCell>
                      <TableCell className="text-[11.5px] text-muted-foreground">{c.whatsapp || c.phone || c.email || '—'}</TableCell>
                      <TableCell className="num text-right text-[12px] font-semibold">{inr(c.total_lifetime_value ?? c.balance_value)}</TableCell>
                      <TableCell className="num text-right text-[12px]">{inr(c.outstanding)}</TableCell>
                      <TableCell>
                        <span className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          c.oldest_days > 30 ? 'bg-destructive/10 text-destructive'
                            : c.oldest_days > 0 ? 'bg-warning/10 text-warning'
                              : 'bg-success/10 text-success',
                        )}>
                          {isSupplier
                            ? c.oldest_days > 30 ? 'Overdue 30d+' : c.oldest_days > 0 ? 'Due soon' : 'Clear'
                            : c.oldest_days > 30 ? 'Churn risk' : c.oldest_days > 0 ? 'Follow up' : 'Healthy'}
                        </span>
                      </TableCell>
                      <TableCell><ChevronRight className="size-4 text-muted-foreground" /></TableCell>
                    </TableRow>
                  ))}
                  {!filtered.length && (
                    <TableRow><TableCell colSpan={7} className="py-12 text-center">
                      <p className="text-sm font-medium text-muted-foreground">No {isSupplier ? 'suppliers' : 'clients'} found</p>
                      <p className="mt-1 text-[12px] text-muted-foreground">Add a {isSupplier ? 'supplier' : 'client'} or adjust your search.</p>
                      <Button size="sm" className="mt-3" onClick={() => setAddOpen(true)}><Plus className="size-3.5" /> Add {isSupplier ? 'supplier' : 'client'}</Button>
                    </TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <AddClientDialog open={addOpen} onOpenChange={setAddOpen} contactType={contactType} onAdded={() => void load()} />
      <SettleModal client={settle} kind={isSupplier ? 'payment' : 'receipt'} onClose={() => setSettle(null)} onSettled={() => { void load(); if (selected) void openProfile(selected); }} />
    </div>
  );
}

function DetailItem({
  label,
  value,
  icon: Icon,
  href,
}: {
  label: string;
  value: string;
  icon: typeof Building2;
  href?: string;
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      {href && value !== '—' ? (
        <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="mt-1 flex items-center gap-1.5 text-[12.5px] text-primary-2 hover:underline">
          <Icon className="size-3.5 shrink-0" />
          <span className="truncate">{value}</span>
        </a>
      ) : (
        <p className="mt-1 flex items-center gap-1.5 text-[12.5px]">
          <Icon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{value}</span>
        </p>
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone = 'default' }: { label: string; value: string; icon: typeof Building2; tone?: 'default' | 'success' | 'warning' | 'danger' }) {
  const tones = {
    default: 'bg-primary/10 text-primary-2',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    danger: 'bg-destructive/10 text-destructive',
  };
  return (
    <Card className="exec-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <span className={cn('grid size-8 place-items-center rounded-xl', tones[tone])}><Icon className="size-4" /></span>
      </div>
      <p className="num mt-2 text-xl font-bold tracking-tight">{value}</p>
    </Card>
  );
}

function ClientProfile({
  client, profile, loading, isSupplier, onBack, onSettle, onReminder,
}: {
  client: Client;
  profile: Profile | null;
  loading: boolean;
  isSupplier: boolean;
  onBack: () => void;
  onSettle: () => void;
  onReminder: () => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const contact = profile?.contact ?? client;

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" className="rounded-full" onClick={onBack}>
        <ArrowLeft className="size-4" /> Back to {isSupplier ? 'suppliers' : 'clients'}
      </Button>

      <Card className="exec-card overflow-hidden">
        <div className="flex flex-col gap-4 bg-gradient-to-r from-primary/10 via-card to-card p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-14 place-items-center rounded-2xl bg-primary/15 text-sm font-bold text-primary-2">{client.name.slice(0, 2).toUpperCase()}</span>
            <div>
              <h1 className="text-xl font-semibold">{client.name}</h1>
              <p className="text-[12px] text-muted-foreground">{client.company_name || client.category || (isSupplier ? 'Supplier' : 'Client')} · {client.gstin || 'No GSTIN'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {client.whatsapp && <Button variant="outline" size="sm" className="rounded-full" asChild><a href={`https://wa.me/${client.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><MessageCircle className="size-3.5" /> WhatsApp</a></Button>}
            {client.email && <Button variant="outline" size="sm" className="rounded-full" asChild><a href={`mailto:${client.email}`}><Mail className="size-3.5" /> Email</a></Button>}
            {!isSupplier && <Button variant="outline" size="sm" className="rounded-full" onClick={onReminder}><Sparkles className="size-3.5" /> AI reminder</Button>}
            <Button size="sm" className="rounded-full" onClick={onSettle}><Wallet className="size-3.5" /> {isSupplier ? 'Record payment' : 'Settle payment'}</Button>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}</div>
      ) : profile ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={isSupplier ? 'Lifetime purchases' : 'Lifetime value'} value={inr(profile.lifetimeValue)} icon={CheckCircle2} tone="success" />
            <StatCard label={isSupplier ? 'Avg bill value' : 'Avg order value'} value={inr(profile.averageOrderValue)} icon={Wallet} />
            <StatCard label={isSupplier ? 'Payable' : 'Outstanding'} value={inr(client.outstanding)} icon={Wallet} tone="warning" />
            <StatCard label={isSupplier ? 'Last purchase' : 'Last order'} value={profile.lastOrderDate ? formatDate(profile.lastOrderDate) : '—'} icon={Clock3} tone={profile.churnRisk === 'high' ? 'danger' : 'default'} />
          </div>

          <Card className="exec-card">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-[14px]">Contact & billing details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem label={isSupplier ? 'Supplier name' : 'Client name'} value={contact.name} icon={Building2} />
              <DetailItem label="Company / shop" value={contact.company_name || '—'} icon={Building2} />
              <DetailItem label="Category" value={contact.category ?? 'Retailer'} icon={Building2} />
              <DetailItem
                label="Phone"
                value={contact.phone || '—'}
                icon={Phone}
                href={contact.phone ? `tel:${contact.phone}` : undefined}
              />
              <DetailItem
                label="WhatsApp"
                value={contact.whatsapp || '—'}
                icon={MessageCircle}
                href={contact.whatsapp ? `https://wa.me/${contact.whatsapp.replace(/\D/g, '')}` : undefined}
              />
              <DetailItem
                label="Email"
                value={contact.email || '—'}
                icon={Mail}
                href={contact.email ? `mailto:${contact.email}` : undefined}
              />
              <DetailItem label="GSTIN" value={contact.gstin || '—'} icon={CheckCircle2} />
              <DetailItem label="State" value={contact.state || '—'} icon={MapPin} />
              <DetailItem label="Payment terms" value={contact.payment_terms ?? 'Net 30'} icon={Clock3} />
              <DetailItem label="Credit limit" value={inr(contact.credit_limit ?? 0)} icon={Wallet} />
              <DetailItem label="Outstanding balance" value={inr(client.outstanding)} icon={Wallet} />
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Billing address</p>
                <p className="mt-1 flex items-start gap-2 text-[12.5px]">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  {contact.address || 'No address on file'}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className={cn('exec-card border-l-4', profile.churnRisk === 'high' ? 'border-l-destructive' : profile.churnRisk === 'medium' ? 'border-l-warning' : 'border-l-success')} hidden={isSupplier}>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-[14px]"><Sparkles className="size-4 text-success" /> AI Client Health & Churn Risk</CardTitle></CardHeader>
            <CardContent>
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                {profile.churnRisk === 'high'
                  ? `This client hasn't ordered in ${profile.daysSinceLastOrder ?? 30}+ days. Send a personalised restock reminder and review their outstanding ${inr(client.outstanding)}.`
                  : profile.churnRisk === 'medium'
                    ? `Ordering cadence is slowing — ${profile.daysSinceLastOrder} days since the last order. A quick check-in could protect ${inr(profile.lifetimeValue)} of lifetime value.`
                    : `Healthy relationship with ${profile.daysSinceLastOrder ?? 0} days since the last order and ${inr(client.outstanding)} outstanding.`}
              </p>
              {profile.daysSinceLastOrder && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {profile.churnRisk === 'high'
                    ? 'Recommendation: Deploy automated restock reminder with 10% discount offer.'
                    : profile.churnRisk === 'medium'
                      ? 'Recommendation: Send a re-engagement survey and offer a small promo on next order.'
                      : 'Recommendation: Continue current engagement schedule – client is healthy.'}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5 text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-muted-foreground">Payment risk</span>
                {profile.averageDaysLate != null ? (
                  <Badge
                    variant={
                      profile.averageDaysLate <= 0 ? 'success' : profile.averageDaysLate <= 7 ? 'warning' : 'danger'
                    }
                  >
                    {profile.averageDaysLate <= 0
                      ? profile.averageDaysLate === 0
                        ? 'Always pays on time'
                        : `Pays ${Math.abs(profile.averageDaysLate)}d early on average`
                      : `Pays ${profile.averageDaysLate} days late on average`}
                  </Badge>
                ) : profile.overdueDocuments > 0 ? (
                  <Badge variant={profile.oldestOverdueDays > 30 ? 'danger' : 'warning'}>
                    {profile.overdueDocuments} overdue invoice{profile.overdueDocuments === 1 ? '' : 's'} · oldest{' '}
                    {profile.oldestOverdueDays}d
                  </Badge>
                ) : (
                  <Badge variant="outline">No late payments on record</Badge>
                )}
                {profile.paymentsAnalyzed > 0 && (
                  <span className="text-muted-foreground">
                    {profile.onTimePayments}/{profile.paymentsAnalyzed} settled on time
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="exec-card overflow-hidden">
              <CardHeader className="border-b border-border pb-3">
                <CardTitle className="text-[14px]">Bill history — {profile.history.length} documents</CardTitle>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Click a bill to see every product, quantity and amount.</p>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[520px] overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-8" />
                        <TableHead>Bill / Date</TableHead>
                        <TableHead>Products</TableHead>
                        <TableHead className="text-right">Bill amount</TableHead>
                        <TableHead className="text-right">Paid</TableHead>
                        <TableHead className="text-right">Balance</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {profile.history.map((h) => {
                        const open = expanded === h.id;
                        return (
                          <Fragment key={h.id}>
                            <TableRow
                              className="cursor-pointer hover:bg-muted/40"
                              onClick={() => setExpanded(open ? null : h.id)}
                            >
                              <TableCell>
                                <ChevronDown className={cn('size-3.5 text-muted-foreground transition-transform', open && 'rotate-180')} />
                              </TableCell>
                              <TableCell>
                                <p className="font-mono text-[11px] font-medium">{h.invoice_no ?? h.bill_no}</p>
                                <p className="text-[10px] text-muted-foreground">{formatDate(h.date)}</p>
                              </TableCell>
                              <TableCell className="max-w-[180px] truncate text-[11px] text-muted-foreground">
                                {h.items.length
                                  ? h.items.map((i) => i.product_name).join(', ')
                                  : `${h.itemCount ?? 0} line items`}
                              </TableCell>
                              <TableCell className="num text-right text-[12px] font-semibold">{inr(h.total)}</TableCell>
                              <TableCell className="num text-right text-[11.5px] text-success">{inr(h.amount_paid)}</TableCell>
                              <TableCell className="num text-right text-[11.5px]">{inr(h.balance)}</TableCell>
                              <TableCell>
                                <span className={cn(
                                  'rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                                  h.status === 'paid' ? 'bg-success/10 text-success'
                                    : h.status === 'overdue' ? 'bg-destructive/10 text-destructive'
                                      : 'bg-warning/10 text-warning',
                                )}>
                                  {h.status}
                                </span>
                              </TableCell>
                            </TableRow>
                            {open && (
                              <TableRow className="bg-muted/20 hover:bg-muted/20">
                                <TableCell colSpan={7} className="p-3">
                                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Line items</p>
                                  <div className="overflow-x-auto">
                                    <table className="w-full min-w-[520px] text-[11.5px]">
                                      <thead>
                                        <tr className="border-b border-border text-left text-[10px] uppercase tracking-wide text-muted-foreground">
                                          <th className="py-1.5">Product</th>
                                          <th className="text-right py-1.5">Qty</th>
                                          <th className="text-right py-1.5">Rate</th>
                                          <th className="text-right py-1.5">Taxable</th>
                                          <th className="text-right py-1.5">GST</th>
                                          <th className="text-right py-1.5">Line total</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {h.items.map((item, i) => (
                                          <tr key={i} className="border-b border-border/50 last:border-0">
                                            <td className="py-1.5">{item.product_name}</td>
                                            <td className="num text-right py-1.5">{qtyNumber(item.qty)}</td>
                                            <td className="num text-right py-1.5">{inr(item.rate)}</td>
                                            <td className="num text-right py-1.5">{inr(item.taxable_value)}</td>
                                            <td className="num text-right py-1.5">{item.gst_rate ?? 0}%</td>
                                            <td className="num text-right py-1.5 font-semibold">{inr(item.line_total)}</td>
                                          </tr>
                                        ))}
                                        {!h.items.length && (
                                          <tr><td colSpan={6} className="py-3 text-center text-muted-foreground">No line items stored for this bill.</td></tr>
                                        )}
                                      </tbody>
                                    </table>
                                  </div>
                                  <div className="mt-2 flex flex-wrap justify-end gap-x-6 gap-y-1 text-[11px]">
                                    {h.subtotal !== undefined && <span>Subtotal <span className="num font-semibold">{inr(h.subtotal)}</span></span>}
                                    {h.tax_total !== undefined && <span>GST <span className="num font-semibold">{inr(h.tax_total)}</span></span>}
                                    <span>Total <span className="num font-semibold text-primary-2">{inr(h.total)}</span></span>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </Fragment>
                        );
                      })}
                      {!profile.history.length && <TableRow><TableCell colSpan={7} className="py-8 text-center text-[12px] text-muted-foreground">No bills yet.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card className="exec-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[14px]">Products {isSupplier ? 'from this supplier' : 'this client buys'}</CardTitle>
                  <p className="text-[11px] text-muted-foreground">
                    {profile.allProducts?.length ?? 0} unique SKUs across {profile.history.length} bills
                  </p>
                </CardHeader>
                <CardContent className="max-h-[300px] space-y-2 overflow-y-auto">
                  {(profile.allProducts ?? profile.favoriteSkus).map((s, i) => (
                    <div key={`${s.name}-${i}`} className="rounded-xl border border-border bg-muted/20 px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="min-w-0 truncate text-[12px] font-medium">{s.name}</span>
                        <span className="num shrink-0 text-[11.5px] font-semibold">{inrCompact(s.revenue)}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-4 text-[10.5px] text-muted-foreground">
                        <span>{qtyNumber(s.qty)} units</span>
                        <span>{s.orders ?? 0} orders</span>
                        <span>Avg {inr(s.avgOrderValue ?? 0)}/order</span>
                      </div>
                    </div>
                  ))}
                  {!(profile.allProducts ?? profile.favoriteSkus).length && (
                    <p className="py-4 text-center text-[12px] text-muted-foreground">No products recorded.</p>
                  )}
                </CardContent>
              </Card>

              <Card className="exec-card">
                <CardHeader className="pb-2"><CardTitle className="text-[14px]">Payment ledger</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {profile.ledger.slice(0, 6).map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-[12px]">
                      <span className="text-muted-foreground">{formatDate(p.paid_on)} · {p.mode}</span>
                      <span className="num font-semibold text-success">{inr(p.amount)}</span>
                    </div>
                  ))}
                  {!profile.ledger.length && <p className="py-4 text-center text-[12px] text-muted-foreground">No payments recorded yet.</p>}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function qtyNumber(v: number): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(v ?? 0));
}

function AddClientDialog({ open, onOpenChange, contactType, onAdded }: { open: boolean; onOpenChange: (v: boolean) => void; contactType: 'customer' | 'supplier'; onAdded: () => void }) {
  const isSupplier = contactType === 'supplier';
  const [form, setForm] = useState({
    name: '', company_name: '', category: 'Retailer', phone: '', whatsapp: '', email: '',
    gstin: '', state: '', address: '', payment_terms: 'Net 30', credit_limit: '0',
  });
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.email.trim() && !isValidEmail(form.email)) {
      toast.error('Enter a valid contact email', {
        description: 'Use a format like name@company.com — invalid addresses bounce invoices and reminders.',
      });
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/contacts', {
        method: 'POST',
        body: JSON.stringify({
          type: contactType, name: form.name, company_name: form.company_name || null,
          category: form.category, phone: form.phone || null, whatsapp: form.whatsapp || null,
          email: form.email ? normalizeEmail(form.email) : null, gstin: form.gstin || null, state: form.state || null,
          address: form.address || null, payment_terms: form.payment_terms,
          credit_limit: round2(form.credit_limit),
        }),
      });
      toast.success(isSupplier ? 'Supplier added' : 'Client added');
      onOpenChange(false);
      onAdded();
    } catch (err) {
      toast.error(isSupplier ? 'Could not add supplier' : 'Could not add client', { description: err instanceof Error ? err.message : '' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isSupplier ? 'Add a supplier' : 'Add a client'}</DialogTitle>
          <DialogDescription>
            {isSupplier
              ? 'Supplier profiles drive payables, purchase history and payment records.'
              : 'Rich profiles power AI client health and churn analysis.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label={isSupplier ? 'Supplier name *' : 'Client name *'}><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required /></Field>
          <Field label={isSupplier ? 'Company / firm name' : 'Company / shop name'}><Input value={form.company_name} onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))} /></Field>
          <Field label="Category">
            <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{['Wholesaler', 'Retailer', 'Distributor', 'Direct'].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Payment terms">
            <Select value={form.payment_terms} onValueChange={(v) => setForm((f) => ({ ...f, payment_terms: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{['Net 15', 'Net 30', 'Immediate'].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></Field>
          <Field label="WhatsApp"><Input value={form.whatsapp} onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))} /></Field>
          <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
          <Field label="GSTIN"><Input value={form.gstin} onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))} /></Field>
          <Field label="State"><Input value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))} /></Field>
          <Field label="Credit limit (₹)"><Input type="number" min={0} value={form.credit_limit} onChange={(e) => setForm((f) => ({ ...f, credit_limit: e.target.value }))} /></Field>
          <div className="sm:col-span-2"><Field label="Billing address"><Input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} /></Field></div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : isSupplier ? 'Add supplier' : 'Add client'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px]">{label}</Label>
      {children}
    </div>
  );
}

function SettleModal({ client, kind, onClose, onSettled }: { client: Client | null; kind: 'receipt' | 'payment'; onClose: () => void; onSettled: () => void }) {
  const [amount, setAmount] = useState('0');
  const [mode, setMode] = useState('cash');
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (client) setAmount(String(client.outstanding)); }, [client]);

  if (!client) return null;
  const value = round2(amount);

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Settle payment — {client.name}</DialogTitle>
          <DialogDescription>Outstanding {inr(client.outstanding)} · oldest bills settle first.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Amount (₹)"><Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Mode">
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{['cash', 'upi', 'bank', 'cheque', 'card', 'credit'].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={saving || value <= 0 || value > Number(client.outstanding) + 0.01}
            onClick={async () => {
              setSaving(true);
              try {
                const d = new Date();
                await apiFetch('/payments', {
                  method: 'POST',
                  body: JSON.stringify({
                    contact_id: client.id, kind, amount: value, mode,
                    paid_on: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
                  }),
                });
                toast.success('Payment recorded');
                onSettled();
                onClose();
              } catch (err) {
                toast.error('Could not record payment', { description: err instanceof Error ? err.message : '' });
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? 'Recording…' : 'Record payment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
