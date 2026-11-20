import { useEffect, useState } from 'react';
import { ArrowRight, Camera, ScanText, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/layout/page-header';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { inr } from '@/lib/format';
import { toast } from '@/components/ui/sonner';

interface OcrLine {
  product_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  gst_rate: number;
  matched_product_id?: string;
}

interface Extracted {
  supplier_name: string | null;
  date: string;
  lines: OcrLine[];
  total_amount: number;
  notes: string | null;
}

export function OcrPage() {
  const { activeBusinessId, businesses } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Extracted | null>(null);
  const [contactId, setContactId] = useState('');
  const [transportCost, setTransportCost] = useState('0');
  const [saving, setSaving] = useState(false);

  // default contact: first supplier
  useEffect(() => {
    if (activeBusinessId && businesses.length && !contactId) {
      setContactId('');
    }
  }, [activeBusinessId, businesses, contactId]);

  function onSelectFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('Upload an image of the bill — JPG, PNG or WebP.');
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
      const res = await apiFetch<Extracted & { contact_id?: string }>('/ocr/parse', {
        method: 'POST',
        body: JSON.stringify({
          image_b64: b64,
          mime_type: file.type.startsWith('image/jpeg') ? 'image/jpeg' : 'image/png',
          contact_id: null,
        }),
      });
      setResult({
        supplier_name: res.supplier_name,
        date: res.date || new Date().toISOString().slice(0, 10),
        lines: (res.lines ?? []).map((l) => ({ ...l, matched_product_id: '' })),
        total_amount: res.total_amount,
        notes: res.notes,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OCR failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function savePurchase() {
    if (!result) return;
    setSaving(true);
    try {
      await apiFetch<{ id: string; count: number }>('/ocr/save', {
        method: 'POST',
        body: JSON.stringify({
          lines: result.lines.map((l) => ({
            product_name: l.product_name,
            quantity: l.quantity,
            unit: l.unit,
            unit_price: l.unit_price,
            gst_rate: l.gst_rate,
          })),
          transport_cost: Number(transportCost) || 0,
          notes: result.notes ?? null,
        }),
      });
      toast.success('Purchase saved from extracted bill');
      setResult(null);
      setFile(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      toast.error('Could not save purchase', { description: msg });
    } finally {
      setSaving(false);
    }
  }

  const hasCatalogMismatches = result ? result.lines.some((l) => l.product_name && !l.matched_product_id && false) : false;
  void hasCatalogMismatches;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Smart OCR" title="Document Reader" description="Scan a supplier bill. Gemini reads it, we verify it, it becomes a purchase." />

      {!result && (
        <Card className="border-dashed border-border/70">
          <CardContent className="grid gap-6 p-8">
            <div className="text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-xl border border-border bg-muted/40">
                <Camera className="size-6 text-muted-foreground" />
              </div>
              <h2 className="mt-3 text-sm font-semibold">Drop your bill image here</h2>
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                JPG, PNG or WebP — a supplier invoice, purchase receipt or bill photo.
              </p>
              <div className="mt-4 border-2 dashed border-dashed border-border/70 bg-muted/20">
                <label className="grid h-40 place-items-center cursor-pointer text-[13px] text-muted-foreground">
                  <ScanText className="mb-2 size-6" />
                  Click or drop to upload
                </label>
                <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp" className="hidden" onChange={onSelectFile} />
              </div>
              {file && previewUrl && (
                <img src={previewUrl} alt="Bill preview" className="mx-auto mt-4 max-h-48 rounded-lg border border-border" />
              )}
              {file && <p className="mt-2 text-[12px] text-muted-foreground">{file.name} — {file.size} bytes</p>}
            </div>
            {error && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/20 px-3 py-2.5 text-[12.5px] text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}
            <div className="flex items-center justify-center gap-3">
              <Button onClick={extract} disabled={!file || loading}>
                Extract data
                <ArrowRight className="ml-2 size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card className="border-border/70">
          <CardHeader className="flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-[15px]">Extracted data — verify before saving</CardTitle>
              <p className="text-[12px] text-muted-foreground">Supplier: {result.supplier_name || '—'} · Date: {result.date} · <Badge variant="warning">{Math.round(result.total_amount)}</Badge></p>
            </div>
            <Button variant="ghost" onClick={() => setResult(null)}><X className="size-4" /></Button>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-[13px] font-semibold text-rose-600 dark:text-rose-400">
              ⚠ Please verify the extracted figures before saving.
            </p>
            {result.notes && <p className="mb-3 text-[12px] text-muted-foreground">{result.notes}</p>}
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-2">Product</th>
                  <th className="text-right py-2 pr-2">Qty</th>
                  <th className="text-right py-2 pr-2">Unit</th>
                  <th className="text-right py-2 pr-2">Unit price (₹)</th>
                  <th className="text-right py-2 pr-2">GST %</th>
                  <th className="text-right py-2 pr-2">Line total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {result.lines.map((l, i) => (
                  <tr key={i} className="border-b border-border/60 last:border-0">
                    <td className="py-2 pr-2 text-[12.5px]">{l.product_name}</td>
                    <td className="text-right py-2 pr-2 text-[12.5px]">{l.quantity}</td>
                    <td className="text-right py-2 pr-2 text-[12.5px]">{l.unit}</td>
                    <td className="text-right py-2 pr-2 font-mono text-[12.5px]">{inr(l.unit_price)}</td>
                    <td className="text-right py-2 pr-2 text-[12.5px]">{l.gst_rate}%</td>
                    <td className="text-right py-2 pr-2 font-mono text-[12.5px]">{inr(Math.round(l.unit_price * l.quantity))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 grid gap-3 text-right text-[12.5px] font-mono">
              <p>Total (₹): <span className="font-semibold text-foreground">{inr(result.total_amount)}</span></p>
              <div className="space-y-1.5">
                <Label>Transport cost (₹)</Label>
                <Input value={transportCost} onChange={(e) => setTransportCost(e.target.value)} type="number" min={0} step="0.01" className="h-8 text-[12.5px]" />
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => { setResult(null); }}>Retake / Edit</Button>
              <Button onClick={savePurchase} disabled={saving || !result.lines.length}>
                {saving ? 'Saving…' : 'Save as purchase (deducts stock)'}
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
