import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { dayBoundsIST, fiscalYearStart, localISODate } from '../lib/date';
import { fetchAllRows } from '../lib/paginate';
import { requireAuth, requireBusiness, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateQuery } from '../middleware/validate';

const reportQuerySchema = z.object({
  type: z.enum(['profit-loss', 'sales-register', 'inventory-valuation', 'aging']),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  category: z.string().max(100).optional(),
  compare: z.enum(['none', 'previous', 'last_year']).optional().default('previous'),
}).strict();

export interface ReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  kind?: 'text' | 'number' | 'money' | 'percent' | 'date';
}

export const reportsRouter = Router();

const r2 = (v: number) => Math.round(v * 100) / 100;

const EXPENSE_LABELS: Record<string, string> = {
  transport: 'Transportation',
  freight: 'Freight',
  rent: 'Rent',
  electricity: 'Electricity',
  salary: 'Wages',
  packaging: 'Packaging',
  utilities: 'Utilities',
  misc: 'Miscellaneous',
  marketing: 'Marketing',
  raw_material: 'Raw Material',
  maintenance: 'Maintenance',
  other: 'Other',
};

function expenseLabel(category: string): string {
  return EXPENSE_LABELS[category] ?? category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function dateRange(q: z.infer<typeof reportQuerySchema>) {
  const end = q.end_date ?? localISODate();
  const start = q.start_date ?? fiscalYearStart();
  if (start > end) {
    throw new AppError(400, 'INVALID_DATE_RANGE', 'The start date must be on or before the end date.');
  }
  return { start, end };
}

function previousRange(start: string, end: string) {
  const startDate = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  const days = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1);
  const prevEnd = new Date(startDate);
  prevEnd.setUTCDate(prevEnd.getUTCDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setUTCDate(prevStart.getUTCDate() - (days - 1));
  return {
    start: prevStart.toISOString().slice(0, 10),
    end: prevEnd.toISOString().slice(0, 10),
  };
}

function lastYearRange(start: string, end: string) {
  const shift = (iso: string) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    return d.toISOString().slice(0, 10);
  };
  return { start: shift(start), end: shift(end) };
}

interface SalesRow {
  invoice_no: string;
  date: string;
  status: string;
  taxable_total: number | null;
  tax_total: number | null;
  total: number | null;
  amount_paid: number | null;
  balance: number | null;
  contacts: { name: string } | Array<{ name: string }> | null;
}

interface InventoryProductRow {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  unit: string;
  current_stock: number | null;
  min_stock_alert: number | null;
  avg_cost: number | null;
  purchase_price: number | null;
  selling_price: number | null;
}

interface AgingRow {
  party_name: string;
  outstanding: number | null;
  not_due: number | null;
  days_1_30: number | null;
  days_31_60: number | null;
  days_61_90: number | null;
  days_90_plus: number | null;
}

reportsRouter.get('/', requireAuth, requireBusiness, validateQuery(reportQuerySchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const q = res.locals.query as z.infer<typeof reportQuerySchema>;
    const { start, end } = dateRange(q);

    const { data: biz } = await admin
      .from('businesses')
      .select('name, gstin, currency')
      .eq('id', ctx.businessId)
      .maybeSingle();
    const businessName = biz?.name ?? 'My Business';

    const meta = {
      title: {
        'profit-loss': 'Profit & Loss Statement',
        'sales-register': 'Sales Register',
        'inventory-valuation': 'Inventory Valuation & Stock Movement',
        aging: 'Receivables & Payables Aging',
      }[q.type],
      businessName,
      gstin: biz?.gstin ?? null,
      currency: biz?.currency ?? 'INR',
      startDate: start,
      endDate: end,
      category: q.category ?? 'All',
    };

    type Kpi = { label: string; value: number; kind: 'money' | 'number' | 'percent' };
    type BuiltReport = {
      columns: ReportColumn[];
      rows: Array<Record<string, unknown>>;
      kpis: Kpi[];
      summary: Record<string, unknown>;
      trend: Array<Record<string, unknown>>;
    };

    const buildProfitLoss = async (rangeStart: string, rangeEnd: string): Promise<BuiltReport> => {
      const invoiceProfits = await fetchAllRows<{ date: string; net_sales: number; cogs: number }>(
        (from, to) =>
          admin
            .from('v_invoice_profit')
            .select('date, net_sales, cogs, status')
            .eq('business_id', ctx.businessId)
            .not('status', 'in', '(draft,cancelled)')
            .gte('date', rangeStart)
            .lte('date', rangeEnd)
            .order('date', { ascending: true })
            .order('invoice_no', { ascending: true })
            .range(from, to),
        'REPORT_PNL_FAILED',
      );
      const exps = await fetchAllRows<{ category: string; amount: number; expense_date: string }>(
        (from, to) =>
          admin
            .from('expenses')
            .select('category, amount, expense_date')
            .eq('business_id', ctx.businessId)
            .neq('category', 'raw_material')
            .gte('expense_date', rangeStart)
            .lte('expense_date', rangeEnd)
            .order('expense_date', { ascending: true })
            .order('id', { ascending: true })
            .range(from, to),
        'REPORT_EXPENSES_FAILED',
      );
      const sales = r2(invoiceProfits.reduce((a, i) => a + Number(i.net_sales ?? 0), 0));
      const cogs = r2(invoiceProfits.reduce((a, i) => a + Number(i.cogs ?? 0), 0));
      const gross = r2(sales - cogs);
      const byCategory = new Map<string, number>();
      for (const e of exps) {
        const cat = String(e.category ?? 'other');
        byCategory.set(cat, (byCategory.get(cat) ?? 0) + Number(e.amount ?? 0));
      }
      const opEx = r2([...byCategory.values()].reduce((a, v) => a + v, 0));
      const net = r2(gross - opEx);
      const selectedCategory = q.category?.trim() || null;
      const categoryLines = [...byCategory.entries()]
        .filter(([cat]) => !selectedCategory || cat === selectedCategory)
        .sort((a, b) => b[1] - a[1])
        .map(([cat, amount]) => ({ label: `${expenseLabel(cat)} expense`, amount: -r2(amount) }));
      if (selectedCategory && !byCategory.has(selectedCategory)) {
        categoryLines.push({ label: `${expenseLabel(selectedCategory)} expense`, amount: 0 });
      }
      if (selectedCategory) {
        const others = r2(opEx - (byCategory.get(selectedCategory) ?? 0));
        if (others > 0) categoryLines.push({ label: 'Other operating expenses', amount: -others });
      }
      const trendMap = new Map<string, { period: string; revenue: number; cogs: number; expenses: number; netProfit: number }>();
      for (const i of invoiceProfits) {
        const period = String(i.date ?? '').slice(0, 7);
        if (!period) continue;
        const cur = trendMap.get(period) ?? { period, revenue: 0, cogs: 0, expenses: 0, netProfit: 0 };
        cur.revenue += Number(i.net_sales ?? 0);
        cur.cogs += Number(i.cogs ?? 0);
        trendMap.set(period, cur);
      }
      for (const e of exps) {
        const period = String(e.expense_date ?? '').slice(0, 7);
        if (!period) continue;
        const cur = trendMap.get(period) ?? { period, revenue: 0, cogs: 0, expenses: 0, netProfit: 0 };
        cur.expenses += Number(e.amount ?? 0);
        trendMap.set(period, cur);
      }
      const trend = [...trendMap.values()]
        .sort((a, b) => a.period.localeCompare(b.period))
        .map((t) => ({
          period: t.period,
          revenue: r2(t.revenue),
          cogs: r2(t.cogs),
          expenses: r2(t.expenses),
          netProfit: r2(t.revenue - t.cogs - t.expenses),
        }));
      return {
        columns: [
          { key: 'label', label: 'Particular', align: 'left' },
          { key: 'amount', label: 'Amount (₹)', align: 'right', kind: 'money' },
        ],
        rows: [
          { label: 'Gross Sales (net of GST)', amount: sales },
          { label: 'Less: Cost of Goods Sold (COGS)', amount: -cogs },
          { label: 'Gross Profit', amount: gross, bold: true },
          ...categoryLines,
          { label: 'Total Operating Expenses', amount: -opEx, bold: true },
          { label: 'Net Profit', amount: net, bold: true },
        ],
        kpis: [
          { label: 'Revenue', value: sales, kind: 'money' },
          { label: 'COGS', value: cogs, kind: 'money' },
          { label: 'Gross Profit', value: gross, kind: 'money' },
          { label: 'Net Profit', value: net, kind: 'money' },
          { label: 'Gross Margin', value: sales > 0 ? r2((gross / sales) * 100) : 0, kind: 'percent' },
          { label: 'Net Margin', value: sales > 0 ? r2((net / sales) * 100) : 0, kind: 'percent' },
        ],
        summary: { revenue: sales, cogs, grossProfit: gross, operatingExpenses: opEx, netProfit: net, selectedCategory },
        trend,
      };
    };

    const buildSalesRegister = async (rangeStart: string, rangeEnd: string): Promise<BuiltReport> => {
      const invoices = await fetchAllRows<SalesRow>(
        (from, to) =>
          admin
            .from('invoices')
            .select('id, invoice_no, date, due_date, status, taxable_total, tax_total, total, amount_paid, balance, contact_id, contacts(name, phone)')
            .eq('business_id', ctx.businessId)
            .gte('date', rangeStart)
            .lte('date', rangeEnd)
            .order('date', { ascending: false })
            .order('invoice_no', { ascending: false })
            .range(from, to),
        'REPORT_SALES_FAILED',
      );
      const list = q.category ? invoices.filter((i) => i.status === q.category) : invoices;
      const rows = list.map((i) => {
        const contact = Array.isArray(i.contacts) ? i.contacts[0] : i.contacts;
        return {
          invoice_no: i.invoice_no,
          date: i.date,
          customer: contact?.name ?? '—',
          taxable_total: Number(i.taxable_total ?? 0),
          tax_total: Number(i.tax_total ?? 0),
          total: Number(i.total ?? 0),
          amount_paid: Number(i.amount_paid ?? 0),
          balance: Number(i.balance ?? 0),
          status: String(i.status ?? ''),
        };
      });
      const totalSales = r2(rows.reduce((a, r) => a + (r.taxable_total as number), 0));
      const totalCollected = r2(rows.reduce((a, r) => a + (r.amount_paid as number), 0));
      const outstanding = r2(rows.reduce((a, r) => a + (r.balance as number), 0));
      const trendMap = new Map<string, { period: string; sales: number; collected: number; outstanding: number; invoices: number }>();
      for (const r of rows) {
        const period = String(r.date ?? '').slice(0, 10);
        if (!period) continue;
        const cur = trendMap.get(period) ?? { period, sales: 0, collected: 0, outstanding: 0, invoices: 0 };
        cur.sales += Number(r.taxable_total ?? 0);
        cur.collected += Number(r.amount_paid ?? 0);
        cur.outstanding += Number(r.balance ?? 0);
        cur.invoices += 1;
        trendMap.set(period, cur);
      }
      const trend = [...trendMap.values()]
        .sort((a, b) => a.period.localeCompare(b.period))
        .map((t) => ({ ...t, sales: r2(t.sales), collected: r2(t.collected), outstanding: r2(t.outstanding) }));
      return {
        columns: [
          { key: 'invoice_no', label: 'Invoice #' },
          { key: 'date', label: 'Date', kind: 'date' },
          { key: 'customer', label: 'Customer' },
          { key: 'taxable_total', label: 'Taxable (₹)', align: 'right', kind: 'money' },
          { key: 'tax_total', label: 'GST (₹)', align: 'right', kind: 'money' },
          { key: 'total', label: 'Total (₹)', align: 'right', kind: 'money' },
          { key: 'amount_paid', label: 'Paid (₹)', align: 'right', kind: 'money' },
          { key: 'balance', label: 'Balance (₹)', align: 'right', kind: 'money' },
          { key: 'status', label: 'Status', align: 'center' },
        ],
        rows,
        kpis: [
          { label: 'Invoices', value: rows.length, kind: 'number' },
          { label: 'Net Sales', value: totalSales, kind: 'money' },
          { label: 'Collected', value: totalCollected, kind: 'money' },
          { label: 'Outstanding', value: outstanding, kind: 'money' },
        ],
        summary: { totalSales, totalCollected, outstanding, invoiceCount: rows.length },
        trend,
      };
    };

    const buildInventoryValuation = async (rangeStart: string, rangeEnd: string): Promise<BuiltReport> => {
      const products = await fetchAllRows<InventoryProductRow>(
        (from, to) =>
          admin
            .from('products')
            .select('id, name, sku, category, unit, current_stock, min_stock_alert, avg_cost, purchase_price, selling_price')
            .eq('business_id', ctx.businessId)
            .eq('is_active', true)
            .order('name', { ascending: true })
            .order('id', { ascending: true })
            .range(from, to),
        'REPORT_INVENTORY_FAILED',
      );
      const prods = q.category ? products.filter((p) => p.category === q.category) : products;
      const bounds = dayBoundsIST(rangeStart);
      const endBounds = dayBoundsIST(rangeEnd);
      const movements = await fetchAllRows<{ product_id: string; qty: number; created_at: string }>(
        (from, to) =>
          admin
            .from('stock_movements')
            .select('product_id, type, qty, unit_cost, created_at')
            .eq('business_id', ctx.businessId)
            .gte('created_at', bounds.start)
            .lte('created_at', endBounds.end)
            .order('created_at', { ascending: true })
            .order('id', { ascending: true })
            .range(from, to),
        'REPORT_MOVEMENTS_FAILED',
      );
      const movementByProduct = new Map<string, { in: number; out: number; net: number }>();
      const trendMap = new Map<string, { period: string; qtyIn: number; qtyOut: number }>();
      for (const m of movements) {
        const cur = movementByProduct.get(m.product_id) ?? { in: 0, out: 0, net: 0 };
        const qty = Number(m.qty ?? 0);
        if (qty > 0) cur.in += qty;
        else cur.out += Math.abs(qty);
        cur.net += qty;
        movementByProduct.set(m.product_id, cur);
        const period = String(m.created_at ?? '').slice(0, 10);
        if (period) {
          const t = trendMap.get(period) ?? { period, qtyIn: 0, qtyOut: 0 };
          if (qty > 0) t.qtyIn += qty;
          else t.qtyOut += Math.abs(qty);
          trendMap.set(period, t);
        }
      }
      const rows = prods.map((p) => {
        const stock = Number(p.current_stock ?? 0);
        const cost = Number(p.avg_cost ?? p.purchase_price ?? 0);
        const mv = movementByProduct.get(p.id) ?? { in: 0, out: 0, net: 0 };
        const dead = stock > 0 && mv.net === 0 && mv.in === 0 && mv.out === 0;
        return {
          name: p.name,
          sku: p.sku ?? '—',
          category: p.category ?? '—',
          unit: p.unit,
          current_stock: stock,
          unit_cost: r2(cost),
          stock_value: r2(stock * cost),
          retail_value: r2(stock * Number(p.selling_price ?? 0)),
          qty_in: r2(mv.in),
          qty_out: r2(mv.out),
          status: dead ? 'Dead Stock' : stock <= Number(p.min_stock_alert ?? 0) ? 'Low Stock' : 'Active',
        };
      });
      const assetValue = r2(rows.reduce((a, r) => a + (r.stock_value as number), 0));
      const deadCount = rows.filter((r) => r.status === 'Dead Stock').length;
      const lowCount = rows.filter((r) => r.status === 'Low Stock').length;
      const trend = [...trendMap.values()]
        .sort((a, b) => a.period.localeCompare(b.period))
        .map((t) => ({ ...t, qtyIn: r2(t.qtyIn), qtyOut: r2(t.qtyOut) }));
      return {
        columns: [
          { key: 'name', label: 'Product' },
          { key: 'sku', label: 'SKU' },
          { key: 'category', label: 'Category' },
          { key: 'unit', label: 'Unit', align: 'center' },
          { key: 'current_stock', label: 'Stock', align: 'right', kind: 'number' },
          { key: 'unit_cost', label: 'Unit Cost (₹)', align: 'right', kind: 'money' },
          { key: 'stock_value', label: 'Stock Value (₹)', align: 'right', kind: 'money' },
          { key: 'retail_value', label: 'Retail Value (₹)', align: 'right', kind: 'money' },
          { key: 'qty_in', label: 'Qty In', align: 'right', kind: 'number' },
          { key: 'qty_out', label: 'Qty Out', align: 'right', kind: 'number' },
          { key: 'status', label: 'Status', align: 'center' },
        ],
        rows,
        kpis: [
          { label: 'Stock Value', value: assetValue, kind: 'money' },
          { label: 'Products', value: rows.length, kind: 'number' },
          { label: 'Low Stock', value: lowCount, kind: 'number' },
          { label: 'Dead Stock', value: deadCount, kind: 'number' },
        ],
        summary: { assetValue, deadCount, lowCount, productCount: rows.length, periodStart: rangeStart, periodEnd: rangeEnd, computedOn: localISODate() },
        trend,
      };
    };

    const buildAging = async (_rangeStart: string, _rangeEnd: string): Promise<BuiltReport> => {
      const aging = await fetchAllRows<AgingRow>(
        (from, to) =>
          admin
            .from('v_receivables_aging')
            .select('contact_id, party_name, phone, outstanding, not_due, days_1_30, days_31_60, days_61_90, days_90_plus')
            .eq('business_id', ctx.businessId)
            .order('outstanding', { ascending: false })
            .order('contact_id', { ascending: true })
            .range(from, to),
        'REPORT_RECEIVABLES_FAILED',
      );
      const payables = await fetchAllRows<AgingRow>(
        (from, to) =>
          admin
            .from('v_payables_aging')
            .select('contact_id, party_name, phone, outstanding, not_due, days_1_30, days_31_60, days_61_90, days_90_plus')
            .eq('business_id', ctx.businessId)
            .order('outstanding', { ascending: false })
            .order('contact_id', { ascending: true })
            .range(from, to),
        'REPORT_PAYABLES_FAILED',
      );
      let rows = [
        ...aging.map((a) => ({
          party: a.party_name,
          contact_type: 'Customer',
          outstanding: Number(a.outstanding ?? 0),
          current: Number(a.not_due ?? 0),
          days_1_30: Number(a.days_1_30 ?? 0),
          days_31_60: Number(a.days_31_60 ?? 0),
          days_61_90: Number(a.days_61_90 ?? 0),
          days_90_plus: Number(a.days_90_plus ?? 0),
        })),
        ...payables.map((p) => ({
          party: p.party_name,
          contact_type: 'Supplier',
          outstanding: Number(p.outstanding ?? 0),
          current: Number(p.not_due ?? 0),
          days_1_30: Number(p.days_1_30 ?? 0),
          days_31_60: Number(p.days_31_60 ?? 0),
          days_61_90: Number(p.days_61_90 ?? 0),
          days_90_plus: Number(p.days_90_plus ?? 0),
        })),
      ];
      if (q.category === 'customer' || q.category === 'supplier') {
        rows = rows.filter((r) => String(r.contact_type).toLowerCase() === q.category);
      }
      const totalDue = r2(rows.filter((r) => r.contact_type === 'Customer').reduce((a, r) => a + (r.outstanding as number), 0));
      const totalPayable = r2(rows.filter((r) => r.contact_type === 'Supplier').reduce((a, r) => a + (r.outstanding as number), 0));
      const overdue = r2(rows.reduce((a, r) => a + ((r.days_1_30 as number) + (r.days_31_60 as number) + (r.days_61_90 as number) + (r.days_90_plus as number)), 0));
      const bucketTrend = (['current', 'days_1_30', 'days_31_60', 'days_61_90', 'days_90_plus'] as const).map((key) => ({
        period: key,
        receivables: r2(rows.filter((r) => r.contact_type === 'Customer').reduce((a, r) => a + Number(r[key] ?? 0), 0)),
        payables: r2(rows.filter((r) => r.contact_type === 'Supplier').reduce((a, r) => a + Number(r[key] ?? 0), 0)),
      }));
      return {
        columns: [
          { key: 'party', label: 'Party' },
          { key: 'contact_type', label: 'Type', align: 'center' },
          { key: 'outstanding', label: 'Outstanding (₹)', align: 'right', kind: 'money' },
          { key: 'current', label: 'Current (₹)', align: 'right', kind: 'money' },
          { key: 'days_1_30', label: '1–30 days (₹)', align: 'right', kind: 'money' },
          { key: 'days_31_60', label: '31–60 days (₹)', align: 'right', kind: 'money' },
          { key: 'days_61_90', label: '61–90 days (₹)', align: 'right', kind: 'money' },
          { key: 'days_90_plus', label: '90+ days (₹)', align: 'right', kind: 'money' },
        ],
        rows,
        kpis: [
          { label: 'Receivables', value: totalDue, kind: 'money' },
          { label: 'Payables', value: totalPayable, kind: 'money' },
          { label: 'Overdue', value: overdue, kind: 'money' },
          { label: 'Parties', value: rows.length, kind: 'number' },
        ],
        summary: { totalReceivables: totalDue, totalPayables: totalPayable, overdue, parties: rows.length },
        trend: bucketTrend,
      };
    };

    const build = q.type === 'profit-loss'
      ? buildProfitLoss
      : q.type === 'sales-register'
        ? buildSalesRegister
        : q.type === 'inventory-valuation'
          ? buildInventoryValuation
          : buildAging;

    const current = await build(start, end);
    let comparison: null | { mode: 'previous' | 'last_year'; startDate: string; endDate: string; kpis: Kpi[]; summary: Record<string, unknown> } = null;
    if (q.compare !== 'none') {
      const cmpRange = q.compare === 'last_year' ? lastYearRange(start, end) : previousRange(start, end);
      const prevReport = await build(cmpRange.start, cmpRange.end);
      comparison = { mode: q.compare, startDate: cmpRange.start, endDate: cmpRange.end, kpis: prevReport.kpis, summary: prevReport.summary };
    }

    res.json({
      type: q.type,
      meta,
      columns: current.columns,
      rows: current.rows,
      kpis: current.kpis,
      summary: current.summary,
      trend: current.trend,
      comparison,
    });
  } catch (err) {
    next(err);
  }
});
