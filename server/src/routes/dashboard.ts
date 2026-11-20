import { Router } from 'express';
import { z } from 'zod';
import { requireBusiness, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { round2 } from '../lib/money';
import { validateQuery } from '../middleware/validate';

const RANGE_MS = {
  today: 1,
  week: 7,
  month: 30,
  quarter: 90,
  year: 365,
} as const;

const dashboardSchema = z.object({
  range: z.enum(['today', 'week', 'month', 'quarter', 'year']).default('month'),
});

export const dashboardRouter = Router();

interface PeriodAggregates {
  revenue: number;
  cogs: number;
  expenses: number;
  netProfit: number;
  marginPct: number;
  pendingReceivables: number;
  productCount: number;
  lowStockCount: number;
  totalReceivables: number;
  overdueOutstanding: number;
}

interface MonthlyPoint {
  month: string; // '2026-10'
  revenue: number;
  cogs: number;
  expenses: number;
  netProfit: number;
}

interface ProductRow {
  name: string;
  units: number;
  revenue: number;
}

interface MarginRow {
  name: string;
  marginPct: number;
}

interface AlertRow {
  name: string;
  stock: number;
  min: number;
}

interface OverdueRow {
  name: string;
  outstanding: number;
  daysOverdue: number;
}

async function periodAggregates(
  admin: ReturnType<typeof requireAdminClient>,
  businessId: string,
  start: string,
  end: string,
): Promise<PeriodAggregates> {
  const { data: invoices, error } = await admin
    .from('invoices')
    .select('taxable_total, amount_paid, balance, status, date, invoice_items(qty, unit_cost)')
    .eq('business_id', businessId)
    .not('status', 'in', '(draft,cancelled)')
    .gte('date', start)
    .lte('date', end)
    .limit(5000);

  if (error) throw new AppError(500, 'DASHBOARD_SQL_FAILED', error.message);

  const revenue = invoices.reduce(
    (acc, i) => acc + Number(i.taxable_total ?? 0),
    0,
  );
  const cogs = invoices.reduce(
    (acc, i) => acc + (i.invoice_items ?? []).reduce((a, ii) => a + Number(ii.qty ?? 0) * Number(ii.unit_cost ?? 0), 0),
    0,
  );

  const { data: expenses } = await admin
    .from('expenses')
    .select('amount, expense_date')
    .eq('business_id', businessId)
    .gte('expense_date', start)
    .lte('expense_date', end)
    .limit(2000);
  const expensesSum = (expenses ?? []).reduce((acc, e) => acc + Number(e.amount ?? 0), 0);

  const { data: receivables } = await admin
    .from('invoices')
    .select('balance')
    .eq('business_id', businessId)
    .not('status', 'in', '(draft,cancelled)')
    .gte('balance', 0.01)
    .limit(5000);
  const pendingReceivables = (receivables ?? []).reduce((acc, i) => acc + Number(i.balance ?? 0), 0);

  const netProfit = round2(revenue - cogs - expensesSum);
  const marginPct = revenue > 0 ? round2((netProfit / revenue) * 100) : 0;

  const { data: products } = await admin
    .from('products')
    .select('is_active, current_stock, min_stock_alert')
    .eq('business_id', businessId)
    .eq('is_active', true)
    .limit(500);
  const productsRows = products ?? [];
  const lowStockCount = productsRows.filter((p) => Number(p.current_stock ?? 0) <= Number(p.min_stock_alert ?? 0)).length;

  const { data: aging } = await admin
    .from('v_receivables_aging')
    .select('outstanding, days_1_30, days_31_60, days_61_90, days_90_plus')
    .eq('business_id', businessId)
    .limit(1000);
  const agingRows = aging ?? [];
  const totalReceivables = agingRows.reduce((acc, r) => acc + Number(r.outstanding ?? 0), 0);
  const overdueOutstanding = agingRows
    .filter((r) => Number(r.days_1_30 ?? 0) + Number(r.days_31_60 ?? 0) + Number(r.days_61_90 ?? 0) + Number(r.days_90_plus ?? 0) > 0)
    .reduce((acc, r) => acc + Number(r.outstanding ?? 0), 0);

  return {
    revenue,
    cogs,
    expenses: expensesSum,
    netProfit,
    marginPct,
    pendingReceivables,
    productCount: productsRows.length,
    lowStockCount,
    totalReceivables,
    overdueOutstanding,
  };
}

function monthKeysBetween(start: string, end: string): string[] {
  const keys: string[] = [];
  const startDate = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T23:59:59Z`);
  while (startDate <= endDate) {
    const key = startDate.toISOString().slice(0, 7); // 'YYYY-MM'
    if (keys[keys.length - 1] !== key) keys.push(key);
    startDate.setMonth(startDate.getMonth() + 1);
  }
  return keys;
}

function monthsInOrder(keys: string[]): string[] {
  // Last 12 months for the chart, newest last.
  return [...keys].sort().slice(-12);
}

function labelMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${monthNames[(m - 1 + 12) % 12]} ${y}`;
}

dashboardRouter.get('/dashboard', requireBusiness, validateQuery(dashboardSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const businessId = ctx.businessId;
    const admin = requireAdminClient();
    const range = res.locals.query.range as keyof typeof RANGE_MS;
    const days = RANGE_MS[range];

    const today = new Date();
    const endDate = new Date(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}T00:00:00Z`);
    const startDate = new Date(endDate.getTime() - days * 86_400_000);
    const start = startDate.toISOString().slice(0, 10);
    const end = endDate.toISOString().slice(0, 10);

    // Previous period of the same length, immediately before the current one.
    const prevEnd = new Date(startDate.getTime() - 86_400_000);
    const prevStart = new Date(prevEnd.getTime() - days * 86_400_000);
    const prevStartStr = prevStart.toISOString().slice(0, 10);
    const prevEndStr = prevEnd.toISOString().slice(0, 10);

    const [kpis, prevKpis] = await Promise.all([
      periodAggregates(admin, businessId, start, end),
      periodAggregates(admin, businessId, prevStartStr, prevEndStr),
    ]);

    // Monthly series (revenue vs expenses vs net profit).
    const { data: invRows } = await admin
      .from('invoices')
      .select('date, status, taxable_total, invoice_items(qty, unit_cost)')
      .eq('business_id', businessId)
      .not('status', 'in', '(draft,cancelled)')
      .gte('date', start)
      .lte('date', end)
      .limit(5000);

    const { data: expRows } = await admin
      .from('expenses')
      .select('expense_date, amount')
      .eq('business_id', businessId)
      .gte('expense_date', start)
      .lte('expense_date', end)
      .limit(2000);

    const invByMonth = new Map<string, { revenue: number; cogs: number }>();
    for (const inv of invRows ?? []) {
      if (!inv.date) continue;
      const key = inv.date.slice(0, 7);
      const entry = invByMonth.get(key) ?? { revenue: 0, cogs: 0 };
      entry.revenue += Number(inv.taxable_total ?? 0);
      entry.cogs += (inv.invoice_items ?? []).reduce(
        (a, ii) => a + Number(ii.qty ?? 0) * Number(ii.unit_cost ?? 0),
        0,
      );
      invByMonth.set(key, entry);
    }
    const expByMonth = new Map<string, number>();
    for (const e of expRows ?? []) {
      if (!e.expense_date) continue;
      const key = e.expense_date.slice(0, 7);
      expByMonth.set(key, (expByMonth.get(key) ?? 0) + Number(e.amount ?? 0));
    }

    const monthly: MonthlyPoint[] = monthsInOrder(monthKeysBetween(start, end)).map((key) => {
      const inv = invByMonth.get(key) ?? { revenue: 0, cogs: 0 };
      const expenses = expByMonth.get(key) ?? 0;
      return {
        month: key,
        revenue: round2(inv.revenue),
        cogs: round2(inv.cogs),
        expenses,
        netProfit: round2(inv.revenue - inv.cogs - expenses),
      };
    });

    // Top 5 best-selling products (by units sold).
    const { data: bestSellersRaw } = await admin
      .from('invoice_items')
      .select('product_id, qty, taxable_value, invoices(date, status)')
      .not('invoice_items.product_id', 'is', null)
      .gte('invoices.date', start)
      .lte('invoices.date', end)
      .limit(5000);

    const { data: productNames } = await admin
      .from('products')
      .select('id, name, unit')
      .eq('business_id', businessId)
      .limit(500);
    const nameById = new Map((productNames ?? []).map((p) => [p.id as string, p.name]));
  
    const unitsByProduct = new Map<string, number>();
    const revenueByProduct = new Map<string, number>();
    for (const row of bestSellersRaw ?? []) {
      const inv = Array.isArray(row.invoices) ? row.invoices[0] : row.invoices;
      if (!inv || inv.status === 'draft' || inv.status === 'cancelled') continue;
      const pid = row.product_id as string;
      const units = Number(row.qty ?? 0);
      unitsByProduct.set(pid, (unitsByProduct.get(pid) ?? 0) + units);
      revenueByProduct.set(pid, (revenueByProduct.get(pid) ?? 0) + Number(row.taxable_value ?? 0));
    }
    const bestSelling: ProductRow[] = [...unitsByProduct.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([pid, units]) => ({
        name: nameById.get(pid) ?? pid,
        units,
        revenue: round2(revenueByProduct.get(pid) ?? 0),
      }));

    // Top 5 highest-margin products.
    const { data: marginRowsRaw } = await admin
      .from('v_product_margins')
      .select('product_id, name, margin_pct')
      .eq('business_id', businessId)
      .gte('units_sold', 0)
      .order('margin_pct', { ascending: false })
      .limit(10);
    const margins: MarginRow[] = (marginRowsRaw ?? [])
      .map((r) => ({ name: r.name, marginPct: Number(r.margin_pct ?? 0) }))
      .filter((r) => r.name)
      .slice(0, 5);

    // Alerts: low stock.
    const { data: lowStockRaw } = await admin
      .from('v_low_stock')
      .select('product_id, name, sku, unit, current_stock, min_stock_alert, stock_value')
      .eq('business_id', businessId)
      .order('current_stock', { ascending: true })
      .limit(10);
    const lowStock: AlertRow[] = (lowStockRaw ?? [])
      .map((r) => ({ name: r.name, stock: Number(r.current_stock ?? 0), min: Number(r.min_stock_alert ?? 0) }))
      .slice(0, 8);

    // Alerts: overdue receivables.
    const { data: overdueRaw } = await admin
      .from('v_receivables_aging')
      .select('party_name, outstanding, days_1_30, days_31_60, days_61_90, days_90_plus')
      .eq('business_id', businessId)
      .gte('outstanding', 0.01)
      .limit(10);
    const overdue: OverdueRow[] = (overdueRaw ?? [])
      .map((r) => ({
        name: r.party_name,
        outstanding: Number(r.outstanding ?? 0),
        daysOverdue: Number(r.days_1_30 ?? 0) + Number(r.days_31_60 ?? 0) + Number(r.days_61_90 ?? 0) + Number(r.days_90_plus ?? 0),
      }))
      .sort((a, b) => b.outstanding - a.outstanding)
      .slice(0, 8);

    // Health score from the three component health factors.
    const marginScore = kpis.marginPct <= 0 ? 0 : Math.min(kpis.marginPct * 10, 100);
    const stockScore = kpis.productCount > 0 ? (kpis.productCount - kpis.lowStockCount) / kpis.productCount * 100 : 100;
    const outstandingTotal = kpis.totalReceivables + kpis.overdueOutstanding;
    const overdueScore = kpis.totalReceivables > 0
      ? Math.max(((outstandingTotal - kpis.overdueOutstanding) / outstandingTotal) * 100, 0)
      : 100;
    const healthScore = Math.max(
      0,
      Math.min(100, Math.round(marginScore * 0.5 + stockScore * 0.3 + overdueScore * 0.2)),
    );

    const recommendations: string[] = [];
    if (lowStock.length > 0) {
      recommendations.push(`Reorder ${lowStock.length} low-stock item${lowStock.length > 1 ? 's' : ''}: ${lowStock.slice(0, 3).map((s) => s.name).join(', ')}.`);
    }
    if (kpis.overdueOutstanding > 0) {
      const names = overdue.slice(0, 2).map((o) => o.name).join(', ');
      recommendations.push(`Follow up with ${overdue.length} overdue customer${overdue.length > 1 ? 's' : ''} (${names}).`);
    }
    if (kpis.marginPct < 8 && kpis.revenue > 0) {
      recommendations.push(`Margin is ${kpis.marginPct}% — review prices or COGS on your best-selling item ${bestSelling[0]?.name ?? 'top product'}.`);
    }
    if (recommendations.length === 0 && kpis.revenue === 0) {
      recommendations.push('Import or enter your first invoice to start tracking profit and stock.');
    }
    recommendations.length = Math.min(recommendations.length, 3);

    // Trend percentages vs previous period.
    const trend = (cur: number, prev: number): number | null =>
      prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 1000 : null;

    res.json({
      range,
      periodStart: start,
      periodEnd: end,
      kpis,
      prev: prevKpis,
      trends: {
        revenue: trend(kpis.revenue, prevKpis.revenue),
        netProfit: trend(kpis.netProfit, prevKpis.netProfit),
        marginPct: trend(kpis.marginPct, prevKpis.marginPct),
        expenses: trend(kpis.expenses, prevKpis.expenses),
      },
      health: { score: healthScore, marginScore, stockScore, overdueScore },
      recommendations,
      monthly,
      bestSelling,
      highestMargin: margins,
      alerts: { lowStock, overdue },
    });
  } catch (err) {
    next(err);
  }
});
