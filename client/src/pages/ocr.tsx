import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Camera, CheckCircle2, ScanText, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageHeader } from '@/components/layout/page-header';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { inr, round2 } from '@/lib/format';
import { toast } from '@/components/ui/sonner';

interface OcrLine {
  product_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  gst_rate: number;
  product_id?: string;
}

interface Extracted {
  supplier_name: string | null;
  supplier_gstin?: string | null;
  date: string;
  lines: OcrLine[];
  total_amount: number;
  notes: string | null;
}

interface Supplier {
  id: string;
  name: string;
}

interface Product {
  id: string;
  name: string;
}

const MAX_FILE_BYTES = 8 * 1024 * 1024;

function localISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 15-character Indian GSTIN: 2 state digits, PAN, entity code, 'Z', checksum. */
function isPlausibleGstin(value: string): boolean {
  const gstin = value.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(gstin);
}

export function OcrPage() {
  const { activeBusinessId } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Extracted | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [contactId, setContactId] = useState('');
  const [billDate, setBillDate] = useState(localISO);
  const [transportCost, setTransportCost] = useState('0');
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!activeBusinessId) return;
    Promise.all([
      apiFetch<{ data: Supplier[] }>('/contacts?type=supplier').catch(() => ({ data: [] as Supplier[] })),
      apiFetch<{ data: Product[] }>('/products?stockStatus=all').catch(() => ({ data: [] as Product[] })),
    ]).then(([c, p]) => {
      setSuppliers(c.data ?? []);
      setProducts(p.data ?? []);
      setContactId((current) => current || c.data?.[0]?.id || '');
    }).catch(() => undefined);
  }, [activeBusinessId]);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const matchedCount = useMemo(() => {
    if (!result) return 0;
    const names = new Set(products.map((p) => p.name.trim().toLowerCase()));
    return result.lines.filter((l) => l.product_id || names.has(l.product_name.trim().toLowerCase())).length;
  }, [result, products]);

  function acceptFile(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('Upload an image of the bill — JPG, PNG or WebP.');
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setError('That image is larger than 8 MB. Use a smaller photo or compress it first.');
      return;
    }
    setFile(f);
    setResult(null);
    setError('');
    setPreviewUrl((u) => { if (u) URL.revokeObjectURL(u); return URL.createObjectURL(f); });
  }

  async function extract() {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const b64 = await fileToBase64(file);
      const mimeType = file.type === 'image/png' || file.type === 'image/webp'
        ? file.type
        : 'image/jpeg';
      const res = await apiFetch<Extracted & { contact_id?: string }>('/ocr/parse', {
        method: 'POST',
        body: JSON.stringify({
          image_b64: b64,
          mime_type: mimeType,
          contact_id: contactId || null,
          supplier_name_hint: result?.supplier_name ?? null,
        }),
      });
      const names = new Map(products.map((p) => [p.name.trim().toLowerCase(), p.id]));
      setResult({
        supplier_name: res.supplier_name,
        supplier_gstin: res.supplier_gstin ?? null,
        date: res.date || localISO(),
        lines: (res.lines ?? []).map((l) => ({
          ...l,
          product_id: names.get(l.product_name.trim().toLowerCase()),
        })),
        total_amount: round2(res.total_amount),
        notes: res.notes,
      });
      setBillDate(res.date || localISO());
      if (res.contact_id) setContactId(res.contact_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OCR failed');
    } finally {
      setLoading(false);
    }
  }

  async function savePurchase() {
    if (!result) return;
    if (!contactId) {
      toast.error('Choose a supplier before saving the purchase.');
      return;
    }
    if (matchedCount < result.lines.length) {
      toast.error('Match every extracted line to a catalogue product before saving.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch<{ id: string; bill_no: string }>('/ocr/save', {
        method: 'POST',
        body: JSON.stringify({
          contact_id: contactId,
          bill_date: billDate,
          lines: result.lines.map((l) => ({
            product_id: l.product_id,
            product_name: l.product_name,
            quantity: l.quantity,
            unit: l.unit,
            unit_price: l.unit_price,
            gst_rate: l.gst_rate,
          })),
          transport_cost: round2(transportCost),
          notes: result.notes ?? null,
        }),
      });
      toast.success('Purchase bill saved — stock and balances updated');
      setResult(null);
      setFile(null);
      setPreviewUrl(null);
    } catch (err) {
      toast.error('Could not save purchase', { description: err instanceof Error ? err.message : '' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Smart OCR"
        title="Document Reader"
        description="Scan a supplier bill, verify the extracted lines, then post it as a purchase."
      />

      <Card className="border-border/70 bg-muted/20">
        <CardContent className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-primary-2">Safe by default</p>
            <ul className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
                <span>Bill images are used only to read this bill and are never saved to a shared library.</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
                <span>Review supplier, date and every line before posting.</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
                <span>Nothing is added to your books or stock until you approve it.</span>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-primary-2">Fields read from each bill</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['Supplier name', 'GSTIN', 'Invoice date', 'Line items', 'GST rate per line', 'Total amount'].map((field) => (
                <span key={field} className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] text-muted-foreground">
                  {field}
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {!result && (
        <Card className="border-dashed border-border/70">
          <CardContent className="grid gap-6 p-5 sm:p-8">
            <div className="text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-xl border border-border bg-muted/40">
                <Camera className="size-6 text-muted-foreground" />
              </div>
              <h2 className="mt-3 text-sm font-semibold">Drop your bill image here</h2>
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                JPG, PNG or WebP — a supplier invoice, purchase receipt or bill photo (max 8 MB).
              </p>
              <div
                className={`mt-4 rounded-xl border-2 border-dashed transition-colors ${dragging ? 'border-primary bg-primary/5' : 'border-border/70 bg-muted/20'}`}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  acceptFile(e.dataTransfer.files?.[0]);
                }}
              >
                <label className="grid h-40 cursor-pointer place-items-center text-[13px] text-muted-foreground">
                  <span>
                    <ScanText className="mx-auto mb-2 size-6" />
                    Click to browse, or drop an image here
                  </span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={(e) => { acceptFile(e.target.files?.[0]); e.target.value = ''; }}
                  />
                </label>
              </div>
              {file && previewUrl && (
                <img src={previewUrl} alt="Bill preview" className="mx-auto mt-4 max-h-48 rounded-lg border border-border" />
              )}
              {file && <p className="mt-2 text-[12px] text-muted-foreground">{file.name} — {(file.size / 1024).toFixed(0)} KB</p>}
            </div>
            {error && (
              <div className="rounded-lg border border-destructive/25 bg-destructive/15 px-3 py-2.5 text-[12.5px] text-destructive">
                {error}
              </div>
            )}
            <div className="flex items-center justify-center gap-3">
              <Button onClick={() => void extract()} disabled={!file || loading}>
                {loading ? 'Reading bill…' : 'Extract data'}
                {!loading && <ArrowRight className="ml-2 size-4" />}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card className="border-border/70">
          <CardHeader className="flex-row items-start justify-between gap-3 pb-3">
            <div className="min-w-0">
              <CardTitle className="text-[15px]">Extracted data — verify before saving</CardTitle>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                <span className="truncate">Supplier: {result.supplier_name || '—'}</span>
                {result.supplier_gstin && (
                  <Badge variant={isPlausibleGstin(result.supplier_gstin) ? 'outline' : 'warning'}>
                    GSTIN {result.supplier_gstin}
                  </Badge>
                )}
                <Badge variant={matchedCount === result.lines.length ? 'success' : 'warning'}>
                  {matchedCount}/{result.lines.length} products matched
                </Badge>
                <Badge variant="outline">{inr(result.total_amount)}</Badge>
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setResult(null)} aria-label="Discard extraction">
              <X className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {result.supplier_gstin && !isPlausibleGstin(result.supplier_gstin) && (
              <p className="mb-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-[12px] text-warning">
                This GSTIN looks invalid — check it against the bill before saving the purchase.
              </p>
            )}
            <p className="mb-3 text-[12.5px] text-warning">
              Verify quantities, prices and product matches — nothing is posted until you save.
            </p>
            {result.notes && <p className="mb-3 text-[12px] text-muted-foreground">{result.notes}</p>}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Supplier *</Label>
                <Select value={contactId} onValueChange={setContactId}>
                  <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                  <SelectContent>
                    {suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                    {!suppliers.length && <SelectItem value="none" disabled>Add a supplier in CRM first</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Bill date</Label>
                <Input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Transport / freight (₹)</Label>
                <Input value={transportCost} onChange={(e) => setTransportCost(e.target.value)} type="number" min={0} step="0.01" />
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-2">Product</th>
                    <th className="text-right py-2 pr-2">Qty</th>
                    <th className="text-right py-2 pr-2">Unit</th>
                    <th className="text-right py-2 pr-2">Unit price</th>
                    <th className="text-right py-2 pr-2">GST %</th>
                    <th className="text-right py-2 pr-2">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {result.lines.map((l, i) => (
                    <tr key={i} className="border-b border-border/60 last:border-0">
                      <td className="py-2 pr-2">
                        <Select
                          value={l.product_id ?? ''}
                          onValueChange={(id) => setResult((current) => current ? {
                            ...current,
                            lines: current.lines.map((line, idx) => idx === i ? { ...line, product_id: id } : line),
                          } : current)}
                        >
                          <SelectTrigger className="h-8 min-w-[180px] text-[12px]">
                            <SelectValue placeholder="Match product…" />
                          </SelectTrigger>
                          <SelectContent>
                            {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        {!l.product_id && <p className="mt-1 text-[10.5px] text-destructive">Extracted as “{l.product_name}”</p>}
                      </td>
                      <td className="text-right py-2 pr-2 text-[12.5px]">{l.quantity}</td>
                      <td className="text-right py-2 pr-2 text-[12.5px]">{l.unit}</td>
                      <td className="text-right py-2 pr-2 font-mono text-[12.5px]">{inr(l.unit_price)}</td>
                      <td className="text-right py-2 pr-2">{l.gst_rate}%</td>
                      <td className="text-right py-2 pr-2 font-mono text-[12.5px]">
                        {inr(round2(l.unit_price * l.quantity * (1 + l.gst_rate / 100)))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 text-right text-[12.5px] font-mono">
              Extracted total: <span className="font-semibold text-foreground">{inr(result.total_amount)}</span>
            </div>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => { setResult(null); setFile(null); }}>Retake / Edit</Button>
              <Button
                onClick={() => void savePurchase()}
                disabled={saving || !result.lines.length || !contactId || matchedCount < result.lines.length}
              >
                {saving ? 'Saving…' : 'Save as purchase (adds stock)'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
