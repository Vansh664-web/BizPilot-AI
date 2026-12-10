import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, Download, Eye, Package, Plus, Share2, Trash2, TrendingUp } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { downloadInvoicePdf, shareInvoicePdf } from '@/lib/invoice-pdf';
import { inr, qty } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Product {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  unit: string;
  purchase_price: number;
  selling_price: number;
  gst_rate: number;
  current_stock: number;
  avg_cost: number;
}

interface Contact {
  id: string;
  type: 'customer' | 'supplier';
  name: string;
  phone: string | null;
  gstin: string | null;
}

interface LineItem {
  product_id: string;
  product_name: string;
  unit: string;
  qty: number;
  unit_price: number;
  discount_pct: number;
  gst_rate: number;
}

interface Transaction {
  type: 'sale' | 'purchase';
  id: string;
  invoice_number: string;
  contact_id: string;
  contact_name: string | null;
  date: string;
  status: string;
  total: number;
  amount_paid: number;
  balance: number;
  created_at: string;
}

interface TransactionDetail extends Transaction {
  contact?: { id: string; name: string; phone: string | null; email: string | null; gstin: string | null } | null;
  items?: Array<{
    id: string;
    product_id: string;
    product_name: string;
    unit: string;
    qty: number;
    rate: number;
    discount_pct: number;
    discount_amount?: number;
    taxable_value: number;
    gst_rate?: number;
    cgst_amount?: number;
    sgst_amount?: number;
    igst_amount?: number;
    tax_amount?: number;
    line_total: number;
    unit_cost: number;
  }>;
  subtotal?: number;
  discount_total?: number;
  tax_total?: number;
  transport_cost?: number;
  notes?: string | null;
  due_date?: string | null;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function statusPill(status: string) {
  switch (status) {
    case 'paid':
      return 'border-success/20 bg-success/10 text-success';
    case 'partial':
      return 'border-warning/30 bg-warning/10 text-warning';
    case 'overdue':
      return 'border-destructive/25 bg-destructive/15 text-destructive';
    case 'cancelled':
      return 'border-destructive/25 bg-destructive/15 text-destructive';
    default:
      return 'border-border bg-muted/50 text-muted-foreground';
  }
}

const TABS = [
  { key: 'all', label: 'All Transactions', icon: Eye },
  { key: 'sale', label: 'Sales Invoices', icon: TrendingUp },
  { key: 'purchase', label: 'Purchase Orders', icon: Package },
] as const;

export function TransactionsPage() {
  const { activeBusinessId, activeBusiness } = useAuth();
  const { pathname } = useLocation();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>(() =>
    pathname.endsWith('/purchases') ? 'purchase' : pathname.endsWith('/sales') ? 'sale' : 'all',
  );
  const [data, setData] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<TransactionDetail | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(0);

  // 200 records render as 25 rows at a time: the page stays light on low-end phones.
  const PAGE_SIZE = 25;
  const pageCount = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const paged = useMemo(
    () => data.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [data, safePage],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: Transaction[] }>(`/transactions?type=${tab}&limit=200`);
      setData(res.data ?? []);
    } catch (err) {
      toast.error('Failed to load transactions', {
        description: err instanceof Error ? err.message : '',
      });
    } finally {
      setLoading(false);
    }
  }, [tab, activeBusinessId]);

  useEffect(() => {
    if (!activeBusinessId) return;
    void load();
  }, [load, activeBusinessId]);

  async function viewDetail(id: string) {
    try {
      const res = await apiFetch<TransactionDetail>(`/transactions/${id}`);
      setDetail(res);
    } catch (err) {
      toast.error('Failed to load transaction', {
        description: err instanceof Error ? err.message : '',
      });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Sales & Purchases"
        title="Transactions"
        description="Sales invoices and purchase bills. GST and stock effects are computed from every line item."
        actions={
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button size="sm">
                <Plus className="size-3.5" />
                New Transaction
              </Button>
            </SheetTrigger>
            <SheetBuilder open={sheetOpen} onOpenChange={setSheetOpen} onDone={() => void load()} />
          </Sheet>
        }
      />

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border border-border/70 bg-muted/30 p-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setPage(0);
              }}
              className={cn(
                'flex flex-1 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                tab === t.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="size-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Transactions table */}
      <Card className="border-border/70">
        <CardHeader className="flex-row items-center justify-between border-b border-border/70 pb-3">
          <CardTitle className="text-[15px]">
            {tab === 'all' ? 'All Transactions' : tab === 'sale' ? 'Sales Invoices' : 'Purchase Orders'}
          </CardTitle>
          <span className="text-[12px] text-muted-foreground">
            {loading
              ? 'Loading…'
              : data.length === 0
                ? '0 records'
                : `${safePage * PAGE_SIZE + 1}–${Math.min(data.length, (safePage + 1) * PAGE_SIZE)} of ${data.length}`}
          </span>
        </CardHeader>
        <CardContent>
          <Table stickyFirstColumn>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Doc #</TableHead>
                <TableHead>Customer / Supplier</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && [0, 1, 2, 3, 4].map((i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={7} className="py-2.5">
                    <Skeleton className="h-6 w-full rounded" />
                  </TableCell>
                </TableRow>
              ))}
              {!loading && paged.map((t) => (
                <TableRow key={t.id} className="hover:bg-muted/40">
                  <TableCell className="font-mono text-[11px] text-muted-foreground">{t.id.slice(-4)}</TableCell>
                  <TableCell>
                    <Badge variant={t.type === 'sale' ? 'default' : 'secondary'}>
                      {t.type === 'sale' ? 'Sale' : 'Purchase'}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-[11px]">{t.invoice_number ?? '—'}</TableCell>
                  <TableCell className="text-[12px]">
                    <span className="font-medium">{t.contact_name ?? '—'}</span>
                    <span className="ml-2 text-[11px] text-muted-foreground">{t.date}</span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-[12.5px]">{inr(t.total)}</TableCell>
                  <TableCell className="text-right">
                    <span
                      className={cn(
                        'inline-flex items-center justify-end gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium',
                        statusPill(t.status),
                      )}
                    >
                      {t.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => void viewDetail(t.id)}>
                      <Eye className="size-3.5" />
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!loading && data.length > PAGE_SIZE && (
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
              <p className="text-[11px] text-muted-foreground">
                Page {safePage + 1} of {pageCount}
              </p>
              <div className="flex items-center gap-1.5">
                <Button variant="outline" size="sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
                  <ChevronLeft className="size-3.5" />
                  Prev
                </Button>
                <Button variant="outline" size="sm" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>
                  Next
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}
          {!loading && data.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <div className="grid size-10 place-items-center rounded-xl border border-border bg-muted/30">
                <Package className="size-5 text-muted-foreground/50" />
              </div>
              <p className="mt-2 text-sm font-medium text-muted-foreground">No {tab === 'purchase' ? 'purchase bills' : 'transactions'} yet</p>
              <p className="text-[12px] text-muted-foreground/70">
                Create a sale invoice or a supplier bill — GST and stock are handled for you.
              </p>
              <Button size="sm" className="mt-3" onClick={() => setSheetOpen(true)}>
                <Plus className="size-3.5" />
                New transaction
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail modal */}
      <TransactionDetailModal
        data={detail}
        onClose={() => setDetail(null)}
        open={detail !== null}
        businessName={activeBusiness?.name ?? null}
        businessGstin={activeBusiness?.gstin ?? null}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Builder sheet — smart transaction form
// ---------------------------------------------------------------------------

function SheetBuilder({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDone: () => void;
}) {
  const [type, setType] = useState<'sale' | 'purchase'>('sale');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [contactId, setContactId] = useState('');
  const [lines, setLines] = useState<LineItem[]>([]);
  const [transport, setTransport] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [paid, setPaid] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function load() {
      const [c1, c2, p] = await Promise.all([
        apiFetch<{ data: Contact[] }>('/contacts?type=customer').catch(() => ({ data: [] as Contact[] })),
        apiFetch<{ data: Contact[] }>('/contacts?type=supplier').catch(() => ({ data: [] as Contact[] })),
        apiFetch<{ data: Product[] }>('/products?stockStatus=all').catch(() => ({ data: [] as Product[] })),
      ]);
      if (cancelled) return;
      setContacts((c1.data ?? []).concat(c2.data ?? []));
      setProducts(p.data ?? []);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setLines([]);
      setTransport('0');
      setDiscount('0');
      setNotes('');
      setDueDate('');
      setPaid('0');
      setContactId('');
      setError('');
    }
  }, [open]);

  // Auto-fill the product line: price from the selling/purchase price, stock shown live.
  function addProduct(lineIndex: number, productId: string) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    setLines((prev) =>
      prev.map((l, i) =>
        i === lineIndex
          ? {
              product_id: product.id,
              product_name: product.name,
              unit: product.unit,
              qty: 1,
              unit_price: type === 'sale' ? product.selling_price : product.purchase_price,
              discount_pct: 0,
              gst_rate: product.gst_rate,
            }
          : l,
      ),
    );
  }

  // Live profit preview — selling total − COGS − transport (sales only)
  const { selling, cogs, gross } = useMemo(() => {
    let selling = 0;
    let cogs = 0;
    const w: string[] = [];
    for (const l of lines) {
      if (!l.product_id) continue;
      const product = products.find((p) => p.id === l.product_id);
      selling += round2(l.unit_price * l.qty);
      cogs += round2((product?.avg_cost ?? 0) * l.qty);
      if (type === 'sale' && product && l.qty > product.current_stock) {
        w.push(`${product.name}: available ${qty(product.current_stock)} < entered ${qty(l.qty)}`);
      }
    }
    void w;
    return { selling, cogs, gross: round2(selling - cogs - (Number(transport) || 0)) };
  }, [lines, products, type, transport]);

  const stockWarnings = useMemo(() => {
    if (type !== 'sale') return [];
    const out: string[] = [];
    for (const l of lines) {
      const product = products.find((p) => p.id === l.product_id);
      if (!product) continue;
      if (l.qty > product.current_stock) {
        out.push(`⚠ ${product.name}: ${qty(product.current_stock)} on hand < ${qty(l.qty)} entered`);
      }
    }
    return out;
  }, [lines, products, type]);

  async function handleSave() {
    const errors = [...stockWarnings];
    const payloadLines = lines
      .filter((l) => l.product_id)
      .map((l) => ({
        product_id: l.product_id,
        qty: l.qty,
        unit_price: round2(l.unit_price),
        discount_pct: l.discount_pct,
        gst_rate: l.gst_rate,
      }));
    if (!contactId) errors.push('Select a customer or supplier.');
    if (!payloadLines.length) errors.push('Add at least one line item.');
    if (errors.length) {
      setError(errors[0]);
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ type: string; invoice_number: string }>('/transactions', {
        method: 'POST',
        body: JSON.stringify({
          type,
          contact_id: contactId,
          items: payloadLines,
          transport_cost: Number(transport) || 0,
          discount: Number(discount) || 0,
          notes: notes.trim() || null,
          due_date: dueDate || null,
          paid_amount: Number(paid) || 0,
        }),
      });
      toast.success(`${type === 'sale' ? 'Invoice' : 'Purchase bill'} saved: ${res.invoice_number}`);
      onOpenChange(false);
      onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save transaction';
      setError(msg);
      toast.error('Could not save transaction', { description: msg });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SheetContent className="sm:max-w-[620px]">
      <SheetHeader>
        <SheetTitle>Create {type === 'sale' ? 'sale invoice' : 'purchase bill'}</SheetTitle>
        <p className="mt-0.5 text-[12px] text-muted-foreground">
          Line items compute GST. Stock effects are derived from line items on save.
        </p>
      </SheetHeader>

      <div className="space-y-4 pt-2">
        {error && (
          <div className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-[12.5px] leading-relaxed text-destructive">
            {error}
          </div>
        )}

        {/* Type + contact */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Type</Label>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border/70 bg-muted/30 p-1">
              {(['sale', 'purchase'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={cn(
                    'rounded-md px-3 py-2 text-[13px] font-medium transition-colors',
                    type === t ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t === 'sale' ? 'Sale' : 'Purchase'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{type === 'sale' ? 'Customer' : 'Supplier'}</Label>
            <Select value={contactId || undefined} onValueChange={(v) => setContactId(v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={type === 'sale' ? 'Select customer…' : 'Select supplier…'} />
              </SelectTrigger>
              <SelectContent>
                {contacts
                  .filter((c) => (type === 'sale' ? c.type === 'customer' : c.type === 'supplier'))
                  .map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="truncate">{c.name}</span>
                      {c.gstin ? <span className="ml-2 text-[10px] text-muted-foreground">{c.gstin}</span> : null}
                    </SelectItem>
                  ))}
                {contacts.filter((c) => (type === 'sale' ? c.type === 'customer' : c.type === 'supplier')).length === 0 && (
                  <SelectItem value="none" disabled>
                    No contacts — add customers/suppliers in CRM first
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Lines */}
        <div className="space-y-2">
          <Label>Line items</Label>
          <div className="space-y-2">
            {lines.map((line, i) => {
              const product = products.find((p) => p.id === line.product_id);
              const warn = type === 'sale' && product && line.qty > product.current_stock;
              return (
                <div key={i} className="rounded-lg border border-border/70 bg-muted/20 p-2.5">
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1.5fr)_60px_60px_auto]">
                    <div className="space-y-1">
                      <Select value={line.product_id} onValueChange={(v) => addProduct(i, v)}>
                        <SelectTrigger className="h-8 text-[12px]">
                          <SelectValue placeholder="Select product…" />
                        </SelectTrigger>
                        <SelectContent>
                          {products
                            .filter((p) => !line.product_id || p.id === line.product_id)
                            .map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                <span className="truncate">{p.name}</span>
                                <span className="ml-2 text-[10px] text-muted-foreground">
                                  {p.unit} · {inr(p.selling_price)} sale · {inr(p.purchase_price)} buy
                                </span>
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      {warn && (
                        <p className="text-[11px] text-destructive">
                          Warning: {product.name} has {qty(product.current_stock)} on hand — you entered{' '}
                          {qty(line.qty)}.
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Qty</Label>
                      <Input
                        className="h-8 text-[12px]"
                        type="number"
                        min="0.001"
                        step="any"
                        value={line.qty}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, idx) => (idx === i ? { ...l, qty: Number(e.target.value) || 0 } : l)),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Unit Price (₹)</Label>
                      <Input
                        className="h-8 text-[12px]"
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unit_price}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, idx) => (idx === i ? { ...l, unit_price: Number(e.target.value) || 0 } : l)),
                          )
                        }
                      />
                    </div>
                    <div className="flex items-end">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Total (₹)</Label>
                      <p className="num text-[12px] font-medium text-muted-foreground">{inr(round2(line.unit_price * line.qty))}</p>
                    </div>
                  </div>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Discount %</Label>
                      <Input
                        className="h-8 text-[12px]"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={line.discount_pct}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, idx) => (idx === i ? { ...l, discount_pct: Number(e.target.value) || 0 } : l)),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">GST %</Label>
                      <Input
                        className="h-8 text-[12px]"
                        type="number"
                        min="0"
                        max="28"
                        value={line.gst_rate}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, idx) => (idx === i ? { ...l, gst_rate: Number(e.target.value) || 0 } : l)),
                          )
                        }
                      />
                    </div>
                    {product && (
                      <div className="text-[10px] text-muted-foreground pt-3">
                        Unit cost: {inr(product.avg_cost)} · on hand: {qty(product.current_stock)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <Button variant="outline" size="sm" onClick={() => setLines((prev) => [...prev, { product_id: '', product_name: '', unit: 'pcs', qty: 1, unit_price: 0, discount_pct: 0, gst_rate: 18 }])}>
            <Plus className="size-3.5" />
            Add item
          </Button>
          {stockWarnings.length > 0 && (
            <div className="space-y-0.5">
              {stockWarnings.map((w) => (
                <p key={w} className="text-[12px] text-destructive">{w}</p>
              ))}
            </div>
          )}
        </div>

        {/* Live profit preview (sales only) */}
        {type === 'sale' && (
          <div className="grid gap-2 rounded-xl border border-border/70 bg-muted/20 p-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              Estimated gross profit (selling − COGS − transport)
            </p>
            <div className="flex items-baseline justify-between gap-3">
              <p className="num text-lg font-semibold text-success">{inr(gross)}</p>
              <p className="text-[11.5px] text-muted-foreground">
                Selling {inr(selling)} − COGS {inr(cogs)} − Transport {inr(transport)}
              </p>
            </div>
          </div>
        )}

        {/* Additional charges + notes + due date + payment */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="tb-transport">{type === 'sale' ? 'Transport cost (₹)' : 'Freight inward (₹)'}</Label>
            <Input id="tb-transport" className="h-9" type="number" min="0" step="0.01" value={transport} onChange={(e) => setTransport(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tb-discount">Discount (₹)</Label>
            <Input id="tb-discount" className="h-9" type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="tb-notes">Notes</Label>
            <Input id="tb-notes" className="h-9" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional — appears on the document." />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tb-due">Due date</Label>
            <Input id="tb-due" className="h-9" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tb-paid">Payment recorded (₹) — sets status Paid/Partial/Pending</Label>
            <Input id="tb-paid" className="h-9" type="number" min="0" step="0.01" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" />
          </div>
        </div>

        <SheetFooter className="border-t border-border/70 pt-4">
          <div className="flex w-full flex-row justify-end gap-2 sm:justify-between">
            <span className="text-[12px] text-muted-foreground">
              {type === 'sale' ? 'Sale with stock deduction' : 'Purchase bill — stock moves up'}
            </span>
            <span className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : `Save ${type === 'sale' ? 'invoice' : 'bill'}`}
              </Button>
            </span>
          </div>
        </SheetFooter>
      </div>
    </SheetContent>
  );
}

// ---------------------------------------------------------------------------
// Detail modal — view + print any transaction
// ---------------------------------------------------------------------------

function TransactionDetailModal({
  data,
  onClose,
  open,
  businessName,
  businessGstin,
}: {
  data: TransactionDetail | null;
  onClose: () => void;
  open: boolean;
  businessName?: string | null;
  businessGstin?: string | null;
}) {
  const [pdfBusy, setPdfBusy] = useState<'download' | 'share' | null>(null);

  async function onDownloadPdf() {
    if (!data) return;
    setPdfBusy('download');
    try {
      await downloadInvoicePdf(data, { businessName, businessGstin });
      toast.success('Invoice PDF downloaded');
    } catch (err) {
      toast.error('Could not create invoice PDF', { description: err instanceof Error ? err.message : '' });
    } finally {
      setPdfBusy(null);
    }
  }

  async function onSharePdf() {
    if (!data) return;
    setPdfBusy('share');
    try {
      const result = await shareInvoicePdf(data, { businessName, businessGstin });
      if (result === 'downloaded') {
        toast.success('Sharing not supported here — PDF downloaded', { description: 'Share the downloaded invoice file.' });
      } else if (result === 'shared') {
        toast.success('Invoice shared');
      }
    } catch (err) {
      toast.error('Could not share invoice PDF', { description: err instanceof Error ? err.message : '' });
    } finally {
      setPdfBusy(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl">
        {data && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl">{data.invoice_number}</DialogTitle>
              <DialogDescription>
                {data.type === 'sale' ? 'Sale invoice' : 'Purchase bill'}
                {data.date ? ` · ${data.date}` : ''}
              </DialogDescription>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide', statusPill(data.status))}>
                  <CheckCircle2 className="size-3" /> {data.status}
                </span>
                {data.contact?.gstin && (
                  <span className="rounded-full border border-border/70 bg-muted/40 px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                    GSTIN {data.contact.gstin}
                  </span>
                )}
              </div>
            </DialogHeader>

            <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Customer / Supplier</p>
              <p className="mt-1 text-sm font-medium">{data.contact?.name ?? data.contact_name ?? '—'}</p>
              <p className="text-[12px] text-muted-foreground">{data.contact?.phone ?? '—'}</p>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Line items</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Taxable Value</TableHead>
                    <TableHead className="text-right">Cost (COGS)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data.items ?? []).map((it) => (
                    <TableRow key={it.id} className="hover:bg-transparent">
                      <TableCell className="text-[12.5px]">
                        <span className="font-medium">{it.product_name}</span>
                        <span className="ml-1 text-[11px] text-muted-foreground">{it.unit}</span>
                      </TableCell>
                      <TableCell className="text-right text-[12.5px]">{qty(it.qty)}</TableCell>
                      <TableCell className="text-right font-mono text-[12px]">{inr(it.rate)}</TableCell>
                      <TableCell className="text-right font-mono text-[12px]">{inr(it.taxable_value)}</TableCell>
                      <TableCell className="text-right font-mono text-[12px]">{inr(it.unit_cost * it.qty)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Summary</p>
              <div className="mt-2 grid gap-1.5 text-[12.5px]">
                <Row label="Subtotal" value={inr(data.subtotal ?? 0)} />
                <Row label="Discount" value={inr(data.discount_total ?? 0)} />
                {data.transport_cost ? <Row label="Transport" value={inr(data.transport_cost)} /> : null}
                <Row label="CGST" value={inr(round2((Number(data.tax_total ?? 0)) / 2))} />
                <Row label="SGST" value={inr(round2((Number(data.tax_total ?? 0)) / 2))} />
                <Row label="IGST" value={inr(0)} />
                <Row label="Total" value={inr(data.total)} />
                <Row label="Paid" value={inr(data.amount_paid)} />
                <Row label="Balance" value={inr(data.balance)} />
              </div>
            </div>

            {data.notes && <div className="text-[12px] text-muted-foreground">{data.notes}</div>}
          </>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button variant="outline" onClick={() => window.print()}>Print</Button>
          {data?.type === 'sale' && (
            <>
              <Button variant="outline" onClick={() => void onDownloadPdf()} disabled={pdfBusy !== null}>
                <Download className="size-3.5" />
                {pdfBusy === 'download' ? 'Preparing…' : 'Download PDF'}
              </Button>
              <Button onClick={() => void onSharePdf()} disabled={pdfBusy !== null}>
                <Share2 className="size-3.5" />
                {pdfBusy === 'share' ? 'Preparing…' : 'Share'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="num font-mono text-foreground">{value}</span>
    </div>
  );
}
