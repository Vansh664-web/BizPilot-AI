import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, History, Loader2, Package, Plus, Search, Upload } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/components/ui/sonner';
import { apiFetch } from '@/lib/api';
import { inr, pct, qty } from '@/lib/format';
import { cn } from '@/lib/utils';

type Product = {
  id: string;
  business_id: string;
  name: string;
  sku: string | null;
  category: string | null;
  hsn_code: string | null;
  unit: string;
  purchase_price: number;
  selling_price: number;
  gst_rate: number;
  min_stock_alert: number;
  current_stock: number;
  avg_cost: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type StockMovement = {
  id: string;
  product_id: string;
  type: string;
  qty: number;
  unit_cost: number;
  note: string | null;
  created_at: string;
  created_by: string | null;
};

const UNIT_OPTIONS = ['pcs', 'kg', 'meters', 'rolls', 'boxes'] as const;

type ImportField =
  | 'name'
  | 'sku'
  | 'category'
  | 'unit'
  | 'purchase_price'
  | 'selling_price'
  | 'gst_rate'
  | 'min_stock_alert';

type ImportRow = {
  name: string;
  sku: string | null;
  category: string | null;
  unit: (typeof UNIT_OPTIONS)[number];
  purchase_price: number;
  selling_price: number;
  gst_rate: number;
  min_stock_alert: number;
};

type ImportPreviewState = {
  rawHeaders: string[];
  rawRows: Array<Record<string, unknown>>;
};

const IMPORT_FIELDS: Array<{ key: ImportField; label: string }> = [
  { key: 'name', label: 'Product name' },
  { key: 'sku', label: 'SKU' },
  { key: 'category', label: 'Category' },
  { key: 'unit', label: 'Unit' },
  { key: 'purchase_price', label: 'Purchase Cost (₹)' },
  { key: 'selling_price', label: 'Selling Price (₹)' },
  { key: 'gst_rate', label: 'GST Rate (%)' },
  { key: 'min_stock_alert', label: 'Min Stock Alert' },
];

function normalizeHeader(v: string): string {
  return v.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function detectColumn(headers: string[], candidates: string[]): string | null {
  for (const c of candidates) {
    const key = normalizeHeader(c);
    const found = headers.find((h) => normalizeHeader(h) === key);
    if (found) return found;
  }
  return null;
}

function autoMapColumns(headers: string[]): Record<ImportField, string | null> {
  return {
    name: detectColumn(headers, ['name', 'product name', 'product', 'title', 'item name']),
    sku: detectColumn(headers, ['sku', 'code', 'product code']),
    category: detectColumn(headers, ['category', 'group', 'type']),
    unit: detectColumn(headers, ['unit', 'unit of measure', 'uom']),
    purchase_price: detectColumn(headers, ['purchase price', 'cost', 'unit cost', 'purchase cost', 'buy price']),
    selling_price: detectColumn(headers, ['selling price', 'sale price', 'retail price', 'price', 'list price']),
    gst_rate: detectColumn(headers, ['gst rate', 'gst', 'tax rate', 'rate']),
    min_stock_alert: detectColumn(headers, ['min stock alert', 'min stock', 'reorder level', 'reorder', 'alert level']),
  };
}

function mapImportRow(raw: Record<string, unknown>, mapping: Record<ImportField, string | null>): ImportRow {
  const get = (f: ImportField) => {
    const col = mapping[f];
    return col ? raw[col] : '';
  };
  return {
    name: String(get('name') ?? '').trim(),
    sku: String(get('sku') ?? '').trim() || null,
    category: String(get('category') ?? '').trim() || null,
    unit: (String(get('unit') ?? 'pcs').trim().toLowerCase() || 'pcs') as (typeof UNIT_OPTIONS)[number],
    purchase_price: Number(get('purchase_price') ?? 0) || 0,
    selling_price: Number(get('selling_price') ?? 0) || 0,
    gst_rate: Number(get('gst_rate') ?? 18) || 18,
    min_stock_alert: Number(get('min_stock_alert') ?? 0) || 0,
  };
}

function stockStatus(stock: number, minAlert: number): 'in_stock' | 'low_stock' | 'out_of_stock' {
  if (stock <= 0) return 'out_of_stock';
  if (stock <= minAlert) return 'low_stock';
  return 'in_stock';
}

export function InventoryPage() {
  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<string>('all');

  useEffect(() => {
    const s = searchParams.get('status');
    const q = searchParams.get('search') || searchParams.get('query') || searchParams.get('q');
    if (s) setStockFilter(s);
    if (q) setSearch(q);
  }, [searchParams]);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);

  const [movementOpen, setMovementOpen] = useState(false);
  const [movementProduct, setMovementProduct] = useState<Product | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(false);

  const [importPreview, setImportPreview] = useState<ImportPreviewState | null>(null);

  async function handleImportProducts(rows: ImportRow[]) {
    const valid = rows.filter((r) => r.name.trim());
    if (!valid.length) {
      toast.error('No valid rows — every import needs a name.');
      return;
    }
    try {
      const res = await apiFetch<{ data: Product[]; count: number }>('/products/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ rows: valid }),
      });
      toast.success(`Imported ${res.count} products`);
      setImportPreview(null);
      await loadProducts();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Import failed';
      toast.error('Import failed', { description: msg });
    }
  }

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: Product[] }>('/products?stockStatus=all');
      setProducts(res.data ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load products';
      toast.error('Could not load products', { description: msg });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const q = search.trim().toLowerCase();
      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchSku = (p.sku ?? '').toLowerCase().includes(q);
        if (!matchName && !matchSku) return false;
      }
      if (categoryFilter !== 'all' && (p.category ?? '') !== categoryFilter) return false;
      if (stockFilter !== 'all') {
        const st = stockStatus(Number(p.current_stock ?? 0), Number(p.min_stock_alert ?? 0));
        if (st !== stockFilter) return false;
      }
      return true;
    });
  }, [products, search, categoryFilter, stockFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, stockFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize],
  );

  const totals = useMemo(() => {
    const totalProducts = products.length;
    let stockValueCost = 0;
    let retailValue = 0;
    let lowCount = 0;
    let outCount = 0;
    for (const p of products) {
      const stock = Number(p.current_stock ?? 0);
      const pc = Number(p.purchase_price ?? 0);
      const sp = Number(p.selling_price ?? 0);
      stockValueCost += stock * pc;
      retailValue += stock * sp;
      const st = stockStatus(stock, Number(p.min_stock_alert ?? 0));
      if (st === 'out_of_stock') outCount += 1;
      else if (st === 'low_stock') lowCount += 1;
    }
    return { totalProducts, stockValueCost, retailValue, lowCount, outCount };
  }, [products]);

  async function openMovements(p: Product) {
    setMovementProduct(p);
    setMovementOpen(true);
    setMovementsLoading(true);
    try {
      const res = await apiFetch<{ data: StockMovement[] }>(`/stock-movements/products/${p.id}/movements`);
      setMovements(res.data ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load movements';
      toast.error('Could not load stock movements', { description: msg });
      setMovements([]);
    } finally {
      setMovementsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Inventory"
        description="Track stock, costs, margins, and movements across your catalogue."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => document.getElementById('csv-import-input')?.click()}>
              <Upload className="size-3.5" />
              Import CSV/XLSX
            </Button>
            <Button size="sm" onClick={() => { setEditingProduct(null); setProductModalOpen(true); }}>
              <Plus className="size-3.5" />
              Add Product
            </Button>
          </>
        }
      />

      <input
        id="csv-import-input"
        type="file"
        accept=".csv,.xlsx,.xls"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const buf = await file.arrayBuffer();
            const XLSX = await import('xlsx');
            const wb = XLSX.read(buf, { type: 'array' });
            const sheet = wb.Sheets[wb.SheetNames[0]];
            const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
            if (!rows.length) {
              toast.error('No rows found in file');
              return;
            }
            const rawHeaders = [...new Set(rows.flatMap((r) => Object.keys(r)))]
              .filter(Boolean)
              .sort((a, b) => a.localeCompare(b));
            setImportPreview({ rawHeaders, rawRows: rows });
            toast.info(`${rows.length} rows found`, {
              description: 'Review the column mapping, then import.',
            });
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Import failed';
            toast.error('Import failed', { description: msg });
          } finally {
            e.target.value = '';
          }
        }}
      />

      {/* Overview cards */}
      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="space-y-3 p-5">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-2.5 w-36" />
            </Card>
          ))}
        </div>
      )}
      <div className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-4', loading && 'hidden')}>
        <Card className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Total Products</p>
          <p className="num mt-2 text-2xl font-semibold tracking-tight">{totals.totalProducts}</p>
          <p className="mt-2 text-[11px] text-muted-foreground">Active catalogue items</p>
        </Card>
        <Card className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Stock Value (Cost)</p>
          <p className="num mt-2 text-2xl font-semibold tracking-tight">{inr(totals.stockValueCost)}</p>
          <p className="mt-2 text-[11px] text-muted-foreground">At purchase cost</p>
        </Card>
        <Card className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Retail Value</p>
          <p className="num mt-2 text-2xl font-semibold tracking-tight">{inr(totals.retailValue)}</p>
          <p className="mt-2 text-[11px] text-muted-foreground">At selling price</p>
        </Card>
        <Card className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Low / Out of Stock</p>
          <p className="num mt-2 text-2xl font-semibold tracking-tight">{totals.lowCount} low</p>
          <p className="mt-2 text-[11px] text-muted-foreground">{totals.outCount} out of stock</p>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Search name or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={stockFilter} onValueChange={setStockFilter}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Stock status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stock</SelectItem>
              <SelectItem value="in_stock">In stock</SelectItem>
              <SelectItem value="low_stock">Low stock</SelectItem>
              <SelectItem value="out_of_stock">Out of stock</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        {/* Mobile: one card per product instead of a 900px-wide table */}
        <div className="divide-y divide-border/70 sm:hidden">
          {loading ? (
            <div className="space-y-2 p-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={`m-skeleton-${i}`} className="h-28 w-full rounded-lg" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-muted-foreground">
              <Package className="mx-auto size-6 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium">
                {products.length === 0 ? 'Your catalogue is empty' : 'No products match these filters'}
              </p>
              <p className="mt-1 text-xs">
                {products.length === 0 ? 'Add your first product to start tracking stock.' : 'Try a different search or clear the filters.'}
              </p>
              {products.length === 0 && (
                <Button size="sm" className="mt-3" onClick={() => { setEditingProduct(null); setProductModalOpen(true); }}>
                  <Plus className="size-3.5" />
                  Add product
                </Button>
              )}
            </div>
          ) : (
            paged.map((p) => {
              const stock = Number(p.current_stock ?? 0);
              const pc = Number(p.purchase_price ?? 0);
              const sp = Number(p.selling_price ?? 0);
              const margin = sp - pc;
              const marginPct = pc > 0 ? (margin / pc) * 100 : 0;
              const st = stockStatus(stock, Number(p.min_stock_alert ?? 0));
              return (
                <div key={`m-${p.id}`} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {p.sku || 'No SKU'} · {p.category || 'Uncategorised'}
                      </p>
                    </div>
                    {st === 'in_stock' && <Badge variant="success">In Stock</Badge>}
                    {st === 'low_stock' && <Badge variant="danger">Low Stock</Badge>}
                    {st === 'out_of_stock' && <Badge variant="danger">Out of Stock</Badge>}
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface-1 p-2.5 text-center">
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Purchase</p>
                      <p className="num text-[12px] font-semibold">{inr(pc)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Selling</p>
                      <p className="num text-[12px] font-semibold">{inr(sp)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Margin</p>
                      <p className={`num text-[12px] font-semibold ${margin >= 0 ? 'text-success' : 'text-destructive'}`}>
                        {pct(marginPct, 1)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] text-muted-foreground">
                      Stock: <span className="num font-medium text-foreground">{qty(stock, 3)} {p.unit}</span>
                    </p>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => { setEditingProduct(p); setProductModalOpen(true); }}>
                        Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => { setAdjustProduct(p); setAdjustOpen(true); }}>
                        Adjust
                      </Button>
                      <Button size="sm" variant="ghost" aria-label="View stock movements" onClick={() => void openMovements(p)}>
                        <History className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden overflow-x-auto sm:block">
          <Table stickyFirstColumn>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Purchase Cost</TableHead>
                <TableHead className="text-right">Selling Price</TableHead>
                <TableHead className="text-right">Margin</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                [0, 1, 2, 3, 4].map((i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell colSpan={7} className="py-2.5">
                      <Skeleton className="h-7 w-full rounded" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    <Package className="mx-auto size-6 text-muted-foreground/50" />
                    <p className="mt-2 text-sm font-medium">
                      {products.length === 0 ? 'Your catalogue is empty' : 'No products match these filters'}
                    </p>
                    <p className="mt-1 text-xs">
                      {products.length === 0 ? 'Add your first product to start tracking stock.' : 'Try a different search or clear the filters.'}
                    </p>
                    {products.length === 0 && (
                      <Button size="sm" className="mt-3" onClick={() => { setEditingProduct(null); setProductModalOpen(true); }}>
                        <Plus className="size-3.5" />
                        Add product
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.length > 0 && paged.map((p) => {
                  const stock = Number(p.current_stock ?? 0);
                  const pc = Number(p.purchase_price ?? 0);
                  const sp = Number(p.selling_price ?? 0);
                  const margin = sp - pc;
                  const marginPct = pc > 0 ? (margin / pc) * 100 : 0;
                  const st = stockStatus(stock, Number(p.min_stock_alert ?? 0));
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.sku || '—'}</div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{p.category || '—'}</TableCell>
                      <TableCell className="text-right num">{inr(pc)}</TableCell>
                      <TableCell className="text-right num">{inr(sp)}</TableCell>
                      <TableCell className="text-right num">
                        <div>{inr(margin)}</div>
                        <div className="text-xs text-muted-foreground">{pct(marginPct, 1)}</div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="num">{qty(stock, 3)} {p.unit}</div>
                        <div className="mt-1">
                          {st === 'in_stock' && <Badge variant="success">In Stock</Badge>}
                          {st === 'low_stock' && <Badge variant="danger">Low Stock</Badge>}
                          {st === 'out_of_stock' && <Badge variant="danger">Out of Stock</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => { setEditingProduct(p); setProductModalOpen(true); }}>
                            Edit
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => { setAdjustProduct(p); setAdjustOpen(true); }}>
                            Adjust stock
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => void openMovements(p)}>
                            <History className="size-3.5" />
                            View movement
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-4 py-3">
            <p className="text-[11.5px] text-muted-foreground">
              Showing{' '}
              <span className="font-medium text-foreground num">
                {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)}
              </span>{' '}
              of <span className="num">{filtered.length}</span> products
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} aria-label="Previous page">
                <ChevronLeft className="size-3.5" /> Prev
              </Button>
              <span className="num text-[11.5px] font-medium text-muted-foreground">
                Page {safePage} / {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)} aria-label="Next page">
                Next <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>
      <ProductFormDialog
        open={productModalOpen}
        onOpenChange={setProductModalOpen}
        product={editingProduct}
        onSaved={() => { void loadProducts(); }}
      />

      {importPreview && (
        <ImportPreviewDialog
          rawHeaders={importPreview.rawHeaders}
          rawRows={importPreview.rawRows}
          onClose={() => setImportPreview(null)}
          onImport={handleImportProducts}
        />
      )}

      {/* Stock Adjustment Modal */}
      <StockAdjustDialog
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
        product={adjustProduct}
        onSaved={() => { void loadProducts(); }}
      />

      {/* Movements Modal */}
      <Dialog open={movementOpen} onOpenChange={setMovementOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Stock Movement History</DialogTitle>
            <DialogDescription>
              {movementProduct ? `${movementProduct.name} (${movementProduct.sku || 'no SKU'})` : 'Product'}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-auto">
            {movementsLoading ? (
              <div className="py-8 text-center text-muted-foreground">
                <Loader2 className="mx-auto size-5 animate-spin" />
                <p className="mt-2 text-sm">Loading movements…</p>
              </div>
            ) : movements.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No movements recorded.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead>Note</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-sm">{new Date(m.created_at).toLocaleString('en-IN')}</TableCell>
                      <TableCell className="text-sm capitalize">{String(m.type).replace('_', ' ')}</TableCell>
                      <TableCell className={cn('text-right num', Number(m.qty) >= 0 ? 'text-success' : 'text-destructive')}>
                        {Number(m.qty) >= 0 ? '+' : ''}{qty(Number(m.qty), 3)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{m.note || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMovementOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// --- Subcomponents ---

function ProductFormDialog({
  open,
  onOpenChange,
  product,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  product: Product | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(product);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    sku: '',
    category: '',
    unit: 'pcs',
    purchase_price: '0',
    selling_price: '0',
    gst_rate: '18',
    min_stock_alert: '0',
  });

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name ?? '',
        sku: product.sku ?? '',
        category: product.category ?? '',
        unit: product.unit ?? 'pcs',
        purchase_price: String(product.purchase_price ?? 0),
        selling_price: String(product.selling_price ?? 0),
        gst_rate: String(product.gst_rate ?? 18),
        min_stock_alert: String(product.min_stock_alert ?? 0),
      });
    } else {
      setForm({ name: '', sku: '', category: '', unit: 'pcs', purchase_price: '0', selling_price: '0', gst_rate: '18', min_stock_alert: '0' });
    }
  }, [product, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim() || null,
        category: form.category.trim() || null,
        unit: form.unit,
        purchase_price: Number(form.purchase_price) || 0,
        selling_price: Number(form.selling_price) || 0,
        gst_rate: Number(form.gst_rate) || 0,
        min_stock_alert: Number(form.min_stock_alert) || 0,
      };
      if (isEdit && product) {
        await apiFetch(`/products/${product.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        toast.success('Product updated');
      } else {
        await apiFetch('/products', { method: 'POST', body: JSON.stringify(payload) });
        toast.success('Product created');
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      toast.error('Could not save product', { description: msg });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Product' : 'Add Product'}</DialogTitle>
          <DialogDescription>Fill product details. Stock is managed via adjustments/purchases.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="p-name">Name *</Label>
              <Input id="p-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-sku">SKU</Label>
              <Input id="p-sku" value={form.sku} onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-category">Category</Label>
              <Input id="p-category" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Unit</Label>
              <Select value={form.unit} onValueChange={(v) => setForm((f) => ({ ...f, unit: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {UNIT_OPTIONS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-gst">GST Rate (%)</Label>
              <Input id="p-gst" type="number" min={0} max={28} value={form.gst_rate} onChange={(e) => setForm((f) => ({ ...f, gst_rate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-pc">Purchase Cost (₹)</Label>
              <Input id="p-pc" type="number" min={0} step="0.01" value={form.purchase_price} onChange={(e) => setForm((f) => ({ ...f, purchase_price: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-sp">Selling Price (₹)</Label>
              <Input id="p-sp" type="number" min={0} step="0.01" value={form.selling_price} onChange={(e) => setForm((f) => ({ ...f, selling_price: e.target.value }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="p-min">Min Stock Alert</Label>
              <Input id="p-min" type="number" min={0} step="0.001" value={form.min_stock_alert} onChange={(e) => setForm((f) => ({ ...f, min_stock_alert: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StockAdjustDialog({
  open,
  onOpenChange,
  product,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  product: Product | null;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [qtyStr, setQtyStr] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) { setQtyStr(''); setReason(''); }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    const adjustmentQty = Number(qtyStr);
    const currentStock = Number(product.current_stock ?? 0);
    // Negative-stock guard: prevent stock from going below zero
    if (adjustmentQty < 0 && currentStock + adjustmentQty < 0) {
      setSaving(false);
      toast.error('Cannot reduce stock below zero', {
        description: `Current stock: ${currentStock}, adjustment: ${adjustmentQty}`,
      });
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/stock-movements/adjustments', {
        method: 'POST',
        body: JSON.stringify({ product_id: product.id, qty: adjustmentQty, reason: reason.trim() }),
      });
      toast.success('Stock adjusted');
      onOpenChange(false);
      onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Adjustment failed';
      toast.error('Could not adjust stock', { description: msg });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Stock Adjustment</DialogTitle>
          <DialogDescription>
            {product ? `Adjust stock for ${product.name}. Use negative qty for reductions (e.g. damaged goods).` : ''}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="adj-qty">Quantity (signed)</Label>
            <Input id="adj-qty" type="number" step="0.001" value={qtyStr} onChange={(e) => setQtyStr(e.target.value)} placeholder="e.g. 10 or -2" required />
            <p className="text-xs text-muted-foreground">Positive adds stock (e.g. Production Output, Audit Correction). Negative reduces (e.g. Damaged Goods).</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adj-reason">Reason / Note *</Label>
            <Input id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged Goods" required />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Adjustment'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Import preview dialog — column mapping + preview table before importing
// ---------------------------------------------------------------------------

function ImportPreviewDialog({
  rawHeaders,
  rawRows,
  onClose,
  onImport,
}: {
  rawHeaders: string[];
  rawRows: Array<Record<string, unknown>>;
  onClose: () => void;
  onImport: (rows: ImportRow[]) => Promise<void>;
}) {
  const autoMapping = useMemo(() => autoMapColumns(rawHeaders), [rawHeaders]);
  const [mapping, setMapping] = useState<Record<ImportField, string | null>>(autoMapping);
  const [rowsToImport, setRowsToImport] = useState<ImportRow[]>(() =>
    rawRows.map((r) => mapImportRow(r, autoMapping)),
  );
  const [importing, setImporting] = useState(false);

  const updateMapping = (field: ImportField, value: string) => {
    const next = { ...mapping, [field]: value || null };
    setMapping(next);
    setRowsToImport(rawRows.map((r) => mapImportRow(r, next)));
  };

  const validCount = rowsToImport.filter((r) => r.name.trim()).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validCount) {
      toast.error('No valid rows — every import needs a name.');
      return;
    }
    setImporting(true);
    try {
      await onImport(rowsToImport);
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import products</DialogTitle>
          <DialogDescription>
            {rawRows.length} rows from your file. Map the columns — a name is required to import.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Column mapping
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {IMPORT_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {field.label}
                  </Label>
                  <Select
                    value={mapping[field.key] ?? 'none'}
                    onValueChange={(v) => updateMapping(field.key, v)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Not mapped" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Not mapped</SelectItem>
                      {rawHeaders.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">Preview of the first 5 rows with your mapping:</p>
          <Table>
            <TableHeader>
              <TableRow>
                {IMPORT_FIELDS.map((f) => (
                  <TableHead key={f.key} className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    {f.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rowsToImport.slice(0, 5).map((row, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  <TableCell className="text-[12px]">{row.name || '—'}</TableCell>
                  <TableCell className="text-[12px]">{row.sku || '—'}</TableCell>
                  <TableCell className="text-[12px]">{row.category || '—'}</TableCell>
                  <TableCell className="text-[12px]">{row.unit || '—'}</TableCell>
                  <TableCell className="text-right text-[12px]">{inr(row.purchase_price)}</TableCell>
                  <TableCell className="text-right text-[12px]">{inr(row.selling_price)}</TableCell>
                  <TableCell className="text-right text-[12px]">{row.gst_rate}%</TableCell>
                  <TableCell className="text-right text-[12px]">{row.min_stock_alert}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-[11px] text-muted-foreground">
            {validCount} of {rawRows.length} rows ready to import.
          </p>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={importing}>
            Cancel
          </Button>
          <Button type="submit" disabled={importing || !validCount} onClick={handleSubmit}>
            {importing ? 'Importing…' : `Import ${validCount} products`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
