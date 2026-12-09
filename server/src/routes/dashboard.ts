import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireBusiness, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { fetchAllRows } from '../lib/paginate';
import { localISODate } from '../lib/date';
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
  month: string; // 'YYYY-MM'
  revenue: number;
  cogs: number;
  expenses: number;
  netProfit: number;
}

interface AgingRow {
  outstanding: number | null;
  not_due: number | null;
  days_1_30: number | null;
  days_31_60: number | null;
  days_61_90: number | null;
  days_90_plus: number | null;
  oldest_days: number | null;
}

function shiftDays(date: Date, days: number): string {
  const copy = new Date(date.getTime());
  copy.setDate(copy.getDate() + days);
  return localISODate(copy);
}

async function periodAggregates(
  admin: ReturnType<typeof requireAdminClient>,
  businessId: string,
  start: string,
  end: string,
): Promise<PeriodAggregates> {
  // v_invoice_profit is business-scoped by every caller and already excludes
  // draft/cancelled documents. It avoids downloading a nested item tree for
  // every invoice just to add two numbers.
  const invoices = await fetchAllRows<{ net_sales: number; cogs: number }>(
    (from, to) =>
      admin
        .from('v_invoice_profit')
        .select('invoice_id, date, net_sales, cogs')
        .eq('business_id', businessId)
        .not('status', 'in', '(draft,cancelled)')
        .gte('date', start)
        .lte('date', end)
        .order('invoice_id', { ascending: true })
        .range(from, to),
    'DASHBOARD_SALES_FAILED',
  );
  const revenue = round2(invoices.reduce((a, i) => a + Number(i.net_sales ?? 0), 0));
  const cogs = round2(invoices.reduce((a, i) => a + Number(i.cogs ?? 0), 0));

  const expenses = await fetchAllRows<{ amount: number }>(
    (from, to) =>
      admin
        .from('expenses')
        .select('amount')
        .eq('business_id', businessId)
        .gte('expense_date', start)
        .lte('expense_date', end)
        .order('id', { ascending: true })
        .range(from, to),
    'DASHBOARD_EXPENSES_FAILED',
  );
  const expensesSum = round2(expenses.reduce((a, e) => a + Number(e.amount ?? 0), 0));

  const products = await fetchAllRows<{ current_stock: number; min_stock_alert: number }>(
    (from, to) =>
      admin
        .from('products')
        .select('is_active, current_stock, min_stock_alert')
        .eq('business_id', businessId)
        .eq('is_active', true)
        .order('id', { ascending: true })
        .range(from, to),
    'DASHBOARD_PRODUCTS_FAILED',
  );
  const lowStockCount = products.filter(
    (p) => Number(p.current_stock ?? 0) <= Number(p.min_stock_alert ?? 0),
  ).length;

  const aging = await fetchAllRows<AgingRow>(
    (from, to) =>
      admin
        .from('v_receivables_aging')
        .select('outstanding, not_due, days_1_30, days_31_60, days_61_90, days_90_plus, oldest_days')
        .eq('business_id', businessId)
        .order('outstanding', { ascending: false })
        .order('contact_id', { ascending: true })
        .range(from, to),
    'DASHBOARD_AGING_FAILED',
  );
  const totalReceivables = round2(aging.reduce((a, r) => a + Number(r.outstanding ?? 0), 0));
  // Only the aged buckets are overdue — a party with one late bill also has
  // current invoices, and those must not be counted as overdue.
  const overdueOutstanding = round2(
    aging.reduce(
      (a, r) =>
        a +
        Number(r.days_1_30 ?? 0) +
        Number(r.days_31_60 ?? 0) +
        Number(r.days_61_90 ?? 0) +
        Number(r.days_90_plus ?? 0),
      0,
    ),
  );

  const netProfit = round2(revenue - cogs - expensesSum);
  const marginPct = revenue > 0 ? round2((netProfit / revenue) * 100) : 0;

  return {
    revenue,
    cogs,
    expenses: expensesSum,
    netProfit,
    marginPct,
    pendingReceivables: totalReceivables,
    productCount: products.length,
    lowStockCount,
    totalReceivables,
    overdueOutstanding,
  };
}

function monthKeysBetween(start: string, end: string): string[] {
  const keys: string[] = [];
  const startDate = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T23:59:59Z`);
  while (startDate <= endDate && keys.length < 24) {
    const key = startDate.toISOString().slice(0, 7);
    if (keys[keys.length - 1] !== key) keys.push(key);
    startDate.setUTCMonth(startDate.getUTCMonth() + 1);
  }
  return keys;
}

dashboardRouter.get('/dashboard', requireAuth, requireBusiness, validateQuery(dashboardSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const businessId = ctx.businessId;
    const admin = requireAdminClient();
    const range = res.locals.query.range as keyof typeof RANGE_MS;
    const days = RANGE_MS[range];

    const end = localISODate();
    const start = shiftDays(new Date(`${end}T00:00:00`), -(days - 1));
    const prevEnd = shiftDays(new Date(`${start}T00:00:00`), -1);
    const prevStart = shiftDays(new Date(`${prevEnd}T00:00:00`), -(days - 1));

    const [kpis, prevKpis] = await Promise.all([
      periodAggregates(admin, businessId, start, end),
      periodAggregates(admin, businessId, prevStart, prevEnd),
    ]);

    // Monthly series. Both sources are business-scoped and paginated.
    const invoiceRows = await fetchAllRows<{ date: string; net_sales: number; cogs: number }>(
      (from, to) =>
        admin
          .from('v_invoice_profit')
          .select('invoice_id, date, net_sales, cogs')
          .eq('business_id', businessId)
          .not('status', 'in', '(draft,cancelled)')
          .gte('date', start)
          .lte('date', end)
          .order('invoice_id', { ascending: true })
          .range(from, to),
      'DASHBOARD_MONTHLY_SALES_FAILED',
    );
    const expenseRows = await fetchAllRows<{ expense_date: string; amount: number }>(
      (from, to) =>
        admin
          .from('expenses')
          .select('expense_date, amount')
          .eq('business_id', businessId)
          .gte('expense_date', start)
          .lte('expense_date', end)
          .order('id', { ascending: true })
          .range(from, to),
      'DASHBOARD_MONTHLY_EXPENSES_FAILED',
    );
    const invByMonth = new Map<string, { revenue: number; cogs: number }>();
    for (const inv of invoiceRows) {
      if (!inv.date) continue;
      const key = String(inv.date).slice(0, 7);
      const entry = invByMonth.get(key) ?? { revenue: 0, cogs: 0 };
      entry.revenue += Number(inv.net_sales ?? 0);
      entry.cogs += Number(inv.cogs ?? 0);
      invByMonth.set(key, entry);
    }
    const expByMonth = new Map<string, number>();
    for (const e of expenseRows) {
      if (!e.expense_date) continue;
      const key = String(e.expense_date).slice(0, 7);
      expByMonth.set(key, (expByMonth.get(key) ?? 0) + Number(e.amount ?? 0));
    }
    const monthly: MonthlyPoint[] = monthKeysBetween(start, end).map((key) => {
      const inv = invByMonth.get(key) ?? { revenue: 0, cogs: 0 };
      const expenses = expByMonth.get(key) ?? 0;
      return {
        month: key,
        revenue: round2(inv.revenue),
        cogs: round2(inv.cogs),
        expenses: round2(expenses),
        netProfit: round2(inv.revenue - inv.cogs - expenses),
      };
    });

    // Best sellers: join through invoices!inner so a line item from another
    // business or a draft/cancelled document can never enter this tenant's chart.
    const lineRows = await fetchAllRows<{
      product_id: string | null;
      qty: number;
      taxable_value: number;
      unit_cost: number | null;
    }>(
      (from, to) =>
        admin
          .from('invoice_items')
          .select('product_id, qty, taxable_value, unit_cost, invoices!inner(date, status, business_id)')
          .eq('business_id', businessId)
          .eq('invoices.business_id', businessId)
          .not('invoices.status', 'in', '(draft,cancelled)')
          .gte('invoices.date', start)
          .lte('invoices.date', end)
          .order('id', { ascending: true })
          .range(from, to),
      'DASHBOARD_TOP_PRODUCTS_FAILED',
    );
    const productRows = await fetchAllRows<{ id: string; name: string; category: string | null }>(
      (from, to) =>
        admin
          .from('products')
          .select('id, name, category')
          .eq('business_id', businessId)
          .order('id', { ascending: true })
          .range(from, to),
      'DASHBOARD_PRODUCT_NAMES_FAILED',
    );
    const nameById = new Map(productRows.map((p) => [String(p.id), String(p.name)]));
    const categoryById = new Map(productRows.map((p) => [String(p.id), p.category || 'Other']));
    const unitsByProduct = new Map<string, number>();
    const revenueByProduct = new Map<string, number>();
    for (const row of lineRows) {
      const pid = row.product_id ? String(row.product_id) : null;
      if (!pid) continue;
      unitsByProduct.set(pid, (unitsByProduct.get(pid) ?? 0) + Number(row.qty ?? 0));
      revenueByProduct.set(pid, (revenueByProduct.get(pid) ?? 0) + Number(row.taxable_value ?? 0));
    }
    const bestSelling = [...unitsByProduct.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([pid, units]) => ({
        name: nameById.get(pid) ?? 'Removed product',
        units: round2(units),
        revenue: round2(revenueByProduct.get(pid) ?? 0),
      }));

    const marginRows = await fetchAllRows<{ name: string; margin_pct: number }>(
      (from, to) =>
        admin
          .from('v_product_margins')
          .select('product_id, name, margin_pct')
          .eq('business_id', businessId)
          .gt('units_sold', 0)
          .order('margin_pct', { ascending: false })
          .range(from, to),
      'DASHBOARD_MARGINS_FAILED',
    );
    const highestMargin = marginRows
      .filter((r) => Boolean(r.name))
      .slice(0, 5)
      .map((r) => ({ name: r.name, marginPct: Number(r.margin_pct ?? 0) }));

    const lowStockRows = await fetchAllRows<{ name: string; current_stock: number; min_stock_alert: number }>(
      (from, to) =>
        admin
          .from('v_low_stock')
          .select('product_id, name, current_stock, min_stock_alert')
          .eq('business_id', businessId)
          .order('current_stock', { ascending: true })
          .range(from, to),
      'DASHBOARD_LOW_STOCK_FAILED',
    );
    const lowStock = lowStockRows.slice(0, 8).map((r) => ({
      name: r.name,
      stock: Number(r.current_stock ?? 0),
      min: Number(r.min_stock_alert ?? 0),
    }));

    const overdueRows = await fetchAllRows<{
      party_name: string;
      outstanding: number;
      oldest_days: number | null;
    }>(
      (from, to) =>
        admin
          .from('v_receivables_aging')
          .select('party_name, outstanding, oldest_days')
          .eq('business_id', businessId)
          .gt('outstanding', 0.01)
          .order('outstanding', { ascending: false })
          .range(from, to),
      'DASHBOARD_OVERDUE_FAILED',
    );
    const overdue = overdueRows
      .filter((r) => Number(r.oldest_days ?? 0) > 0)
      .slice(0, 8)
      .map((r) => ({
        name: r.party_name,
        outstanding: Number(r.outstanding ?? 0),
        daysOverdue: Number(r.oldest_days ?? 0),
      }));

    // --- Executive dashboard extras ---------------------------------------
    const allCustomers = await fetchAllRows<{ id: string; name: string; is_active: boolean }>(
      (from, to) =>
        admin
          .from('contacts')
          .select('id, name, is_active')
          .eq('business_id', businessId)
          .eq('type', 'customer')
          .order('id', { ascending: true })
          .range(from, to),
      'DASHBOARD_CUSTOMERS_FAILED',
    );
    const nameByIdAll = new Map(allCustomers.map((c) => [String(c.id), String(c.name)]));
    const today = localISODate();

    const allInvoices = await fetchAllRows<{
      contact_id: string;
      total: number;
      taxable_total: number;
      amount_paid: number;
      balance: number;
      due_date: string | null;
      status: string;
    }>(
      (from, to) =>
        admin
          .from('invoices')
          .select('id, contact_id, total, taxable_total, amount_paid, balance, due_date, status')
          .eq('business_id', businessId)
          .not('status', 'in', '(draft,cancelled)')
          .order('id', { ascending: true })
          .range(from, to),
      'DASHBOARD_CASHFLOW_FAILED',
    );

    const paidAmount = round2(allInvoices.reduce((a, i) => a + Number(i.amount_paid ?? 0), 0));
    const pendingAmount = round2(
      allInvoices
        .filter((i) => Number(i.balance ?? 0) > 0 && (!i.due_date || i.due_date >= today))
        .reduce((a, i) => a + Number(i.balance ?? 0), 0),
    );
    const overdueAmount = round2(
      allInvoices
        .filter((i) => Number(i.balance ?? 0) > 0 && i.due_date && i.due_date < today)
        .reduce((a, i) => a + Number(i.balance ?? 0), 0),
    );
    const invoiceTotal = paidAmount + pendingAmount + overdueAmount;
    const cashFlow = {
      paidAmount,
      pendingAmount,
      overdueAmount,
      paidPct: invoiceTotal > 0 ? round2((paidAmount / invoiceTotal) * 100) : 0,
      pendingPct: invoiceTotal > 0 ? round2((pendingAmount / invoiceTotal) * 100) : 0,
      overduePct: invoiceTotal > 0 ? round2((overdueAmount / invoiceTotal) * 100) : 0,
    };

    const invoiceCountByContact = new Map<string, number>();
    const revenueByContact = new Map<string, number>();
    for (const inv of allInvoices) {
      const cid = String(inv.contact_id);
      invoiceCountByContact.set(cid, (invoiceCountByContact.get(cid) ?? 0) + 1);
      revenueByContact.set(cid, (revenueByContact.get(cid) ?? 0) + Number(inv.taxable_total ?? 0));
    }
    const withOrders = [...invoiceCountByContact.values()].filter((n) => n > 0);
    const repeatClients = withOrders.filter((n) => n >= 2).length;
    const clients = {
      active: allCustomers.filter((c) => c.is_active).length,
      repeatRate: withOrders.length ? round2((repeatClients / withOrders.length) * 100) : 0,
    };

    const agingAll = await fetchAllRows<{ contact_id: string; party_name: string; outstanding: number; oldest_days: number }>(
      (from, to) =>
        admin
          .from('v_receivables_aging')
          .select('contact_id, party_name, outstanding, oldest_days')
          .eq('business_id', businessId)
          .order('outstanding', { ascending: false })
          .range(from, to),
      'DASHBOARD_RECEIVABLES_QUEUE_FAILED',
    );
    const overdueByContact = new Map(agingAll.map((a) => [String(a.contact_id), a]));
    const topClients = [...revenueByContact.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([cid, revenue]) => {
        const aging = overdueByContact.get(cid);
        return {
          id: cid,
          name: nameByIdAll.get(cid) ?? aging?.party_name ?? 'Client',
          revenue: round2(revenue),
          outstanding: round2(Number(aging?.outstanding ?? 0)),
          reliability: Number(aging?.oldest_days ?? 0) > 0 ? 'Needs follow-up' : 'Reliable',
        };
      });

    // Category split must use the same invoice lines and date window as the KPI
    // cards. v_product_margins is all-time, which made the pie total disagree
    // with period revenue.
    const categoryMap = new Map<string, { revenue: number; profit: number }>();
    for (const row of lineRows) {
      const pid = row.product_id ? String(row.product_id) : null;
      const key = (pid ? categoryById.get(pid) : null) ?? 'Other';
      const cur = categoryMap.get(key) ?? { revenue: 0, profit: 0 };
      const revenue = Number(row.taxable_value ?? 0);
      cur.revenue += revenue;
      cur.profit += revenue - Number(row.qty ?? 0) * Number(row.unit_cost ?? 0);
      categoryMap.set(key, cur);
    }
    const sortedCategories = [...categoryMap.entries()]
      .map(([name, v]) => ({ name, revenue: round2(v.revenue), profit: round2(v.profit) }))
      .sort((a, b) => b.revenue - a.revenue);
    // Keep the pie readable without losing money: fold the long tail into
    // "Other" so the centre total still equals period revenue.
    const categories = sortedCategories.slice(0, 5);
    const tail = sortedCategories.slice(5);
    if (tail.length) {
      categories.push({
        name: 'Other',
        revenue: round2(tail.reduce((a, c) => a + c.revenue, 0)),
        profit: round2(tail.reduce((a, c) => a + c.profit, 0)),
      });
    }

    const stockRows = await fetchAllRows<{ current_stock: number; avg_cost: number }>(
      (from, to) =>
        admin
          .from('products')
          .select('current_stock, avg_cost')
          .eq('business_id', businessId)
          .eq('is_active', true)
          .order('id', { ascending: true })
          .range(from, to),
      'DASHBOARD_STOCK_VALUE_FAILED',
    );
    const stockValue = round2(stockRows.reduce((a, p) => a + Number(p.current_stock ?? 0) * Number(p.avg_cost ?? 0), 0));
    const optimalPct = stockRows.length
      ? round2(((stockRows.length - kpis.lowStockCount) / stockRows.length) * 100)
      : 100;
    const inventoryHealth = { stockValue, optimalPct, lowStockCount: kpis.lowStockCount };

    const recentInvoices = await fetchAllRows<{
      id: string; invoice_no: string; date: string; total: number; status: string;
      contacts: { name: string } | Array<{ name: string }> | null;
    }>(
      (from, to) =>
        admin
          .from('invoices')
          .select('id, invoice_no, date, total, status, created_at, contacts(name)')
          .eq('business_id', businessId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to),
      'DASHBOARD_RECENT_SALES_FAILED',
    );
    const recentPurchases = await fetchAllRows<{
      id: string; bill_no: string | null; date: string; total: number; status: string;
      contacts: { name: string } | Array<{ name: string }> | null;
    }>(
      (from, to) =>
        admin
          .from('purchases')
          .select('id, bill_no, date, total, status, created_at, contacts(name)')
          .eq('business_id', businessId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to),
      'DASHBOARD_RECENT_PURCHASES_FAILED',
    );
    const contactLabel = (value: unknown) => {
      const c = Array.isArray(value) ? value[0] : value;
      return (c as { name?: string } | null)?.name ?? '—';
    };
    const recentActivity = [
      ...recentInvoices.slice(0, 6).map((i) => ({
        id: i.id, reference: i.invoice_no, party: contactLabel(i.contacts),
        date: i.date, amount: round2(Number(i.total ?? 0)),
        type: 'sale' as const, status: i.status,
      })),
      ...recentPurchases.slice(0, 6).map((p) => ({
        id: p.id, reference: p.bill_no ?? 'Bill', party: contactLabel(p.contacts),
        date: p.date, amount: round2(Number(p.total ?? 0)),
        type: 'purchase' as const, status: p.status,
      })),
    ].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8);

    const receivablesQueue = agingAll
      .filter((a) => Number(a.outstanding ?? 0) > 0.01)
      .slice(0, 6)
      .map((a) => ({
        id: String(a.contact_id),
        client: a.party_name,
        outstanding: round2(Number(a.outstanding ?? 0)),
        overdueDays: Number(a.oldest_days ?? 0),
      }));

    const marginScore = kpis.marginPct <= 0 ? 0 : Math.min(kpis.marginPct * 10, 100);
    const stockScore = kpis.productCount > 0
      ? ((kpis.productCount - kpis.lowStockCount) / kpis.productCount) * 100
      : 100;
    const overdueScore = kpis.totalReceivables > 0
      ? Math.max(((kpis.totalReceivables - kpis.overdueOutstanding) / kpis.totalReceivables) * 100, 0)
      : 100;
    const healthScore = Math.max(
      0,
      Math.min(100, Math.round(marginScore * 0.5 + stockScore * 0.3 + overdueScore * 0.2)),
    );

    const recommendations: string[] = [];
    if (lowStock.length > 0) {
      recommendations.push(
        `Reorder ${lowStock.length} low-stock item${lowStock.length > 1 ? 's' : ''}: ${lowStock.slice(0, 3).map((s) => s.name).join(', ')}.`,
      );
    }
    if (kpis.overdueOutstanding > 0) {
      recommendations.push(
        `Follow up on ${overdue.length} overdue customer${overdue.length > 1 ? 's' : ''} (${overdue.slice(0, 2).map((o) => o.name).join(', ')}).`,
      );
    }
    if (kpis.marginPct < 8 && kpis.revenue > 0) {
      recommendations.push(
        `Margin is ${kpis.marginPct}% — review pricing on ${bestSelling[0]?.name ?? 'your top product'}.`,
      );
    }
    if (!recommendations.length && kpis.revenue === 0) {
      recommendations.push('Add your first invoice or load demo data to start tracking profit and stock.');
    }

    const trend = (cur: number, prev: number): number | null =>
      prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null;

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
      health: {
        score: healthScore,
        marginScore: Math.round(marginScore),
        stockScore: Math.round(stockScore),
        overdueScore: Math.round(overdueScore),
      },
      recommendations: recommendations.slice(0, 3),
      monthly,
      bestSelling,
      highestMargin,
      alerts: { lowStock, overdue },
      inventoryHealth,
      cashFlow,
      clients,
      categories,
      topClients,
      recentActivity,
      receivablesQueue,
    });
  } catch (err) {
    next(err);
  }
});
