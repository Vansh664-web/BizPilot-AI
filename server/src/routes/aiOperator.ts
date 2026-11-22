import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { fetchAllRows } from '../lib/paginate';
import { localISODate } from '../lib/date';
import { computeLine, round2 } from '../lib/money';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { requireUuid, validateQuery } from '../middleware/validate';

export const aiOperatorRouter = Router();

type Admin = ReturnType<typeof requireAdminClient>;
type OpKind = 'restock_purchase' | 'payment_followups' | 'replenishment_invoices';
type OpStatus = 'pending' | 'approved' | 'rejected';

interface ProductRow {
  id: string;
  name: string;
  sku: string | null;
  unit: string | null;
  category: string | null;
  current_stock: number;
  min_stock_alert: number;
  avg_cost: number;
  selling_price: number;
  gst_rate: number;
  is_active: boolean;
}

interface MovementRow {
  product_id: string;
  qty: number;
  created_at: string;
}

interface AgingRow {
  contact_id: string;
  party_name: string;
  phone: string | null;
  outstanding: number;
  oldest_days: number;
  days_1_30: number;
  days_31_60: number;
  days_61_90: number;
  days_90_plus: number;
}

interface ContactRow {
  id: string;
  type: 'customer' | 'supplier';
  name: string;
  phone: string | null;
}

interface OpenInvoiceRow {
  id: string;
  invoice_no: string;
  contact_id: string;
  date: string;
  due_date: string | null;
  balance: number;
}

interface HistoryLineRow {
  product_id: string | null;
  description: string;
  qty: number;
  rate: number;
  taxable_value: number;
  invoices: { contact_id: string; date: string; status: string } | Array<{ contact_id: string; date: string; status: string }> | null;
}

interface ProfitRow {
  invoice_id: string;
  date: string;
  status: string;
  contact_id: string;
  net_sales: number;
  cogs: number;
}

interface TodayInvoiceRow {
  id: string;
  invoice_no: string;
  contact_id: string;
  taxable_total: number;
  total: number;
  amount_paid: number;
  status: string;
  contacts: { name: string } | Array<{ name: string }> | null;
}

interface OperationRow {
  id: string;
  operation_date: string;
  kind: OpKind;
  status: OpStatus;
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  summary: string;
  reason: string;
  impact_amount: number;
  confidence: number;
  payload: Record<string, unknown>;
  prepared_docs: Artifact[];
  approved_at: string | null;
  rejected_at: string | null;
  created_at: string;
  updated_at: string;
}

interface Artifact {
  id?: string;
  kind: 'purchase_order' | 'draft_invoice' | 'message';
  label: string;
  number?: string | null;
  amount?: number;
  body?: string;
  phone?: string | null;
  href?: string | null;
  meta?: Record<string, unknown>;
}

interface RestockItem {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  onHand: number;
  minAlert: number;
  unitsSold30d: number;
  suggestedQty: number;
  unitCost: number;
  gstRate: number;
  estimatedCost: number;
  expectedRevenue: number;
}

interface FollowupClient {
  contactId: string;
  name: string;
  phone: string | null;
  outstanding: number;
  overdueDays: number;
  invoices: Array<{ id: string; invoiceNo: string; balance: number; dueDate: string | null }>;
  message: string;
}

interface DraftInvoiceClient {
  contactId: string;
  name: string;
  phone: string | null;
  rationale: string;
  total: number;
  items: Array<{
    productId: string;
    name: string;
    qty: number;
    rate: number;
    gstRate: number;
    unitCost: number;
    lineTotal: number;
  }>;
}

interface OperationCandidate {
  kind: OpKind;
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  summary: string;
  reason: string;
  impactAmount: number;
  confidence: number;
  payload: Record<string, unknown>;
}

const inrText = (value: number): string =>
  `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(round2(value))}`;

function contactName(value: TodayInvoiceRow['contacts']): string {
  const contact = Array.isArray(value) ? value[0] : value;
  return contact?.name ?? 'Client';
}

function daysBetween(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

async function nextDocNo(admin: Admin, businessId: string, kind: 'PUR' | 'INV'): Promise<string> {
  const { data, error } = await admin.rpc('fn_next_doc_no', {
    p_business_id: businessId,
    p_kind: kind,
  });
  if (error || !data) {
    return `${kind === 'PUR' ? 'PO' : 'INV'}-${Date.now()}`;
  }
  return String(data);
}

async function loadProducts(admin: Admin, businessId: string): Promise<ProductRow[]> {
  return fetchAllRows<ProductRow>(
    (from, to) =>
      admin
        .from('products')
        .select('id, name, sku, unit, category, current_stock, min_stock_alert, avg_cost, selling_price, gst_rate, is_active')
        .eq('business_id', businessId)
        .eq('is_active', true)
        .order('name')
        .range(from, to),
    'OPERATOR_PRODUCTS_FAILED',
  );
}

async function loadAging(admin: Admin, businessId: string): Promise<AgingRow[]> {
  return fetchAllRows<AgingRow>(
    (from, to) =>
      admin
        .from('v_receivables_aging')
        .select('contact_id, party_name, phone, outstanding, oldest_days, days_1_30, days_31_60, days_61_90, days_90_plus')
        .eq('business_id', businessId)
        .gt('outstanding', 0.01)
        .order('outstanding', { ascending: false })
        .range(from, to),
    'OPERATOR_AGING_FAILED',
  );
}

async function loadOpenInvoices(admin: Admin, businessId: string): Promise<OpenInvoiceRow[]> {
  return fetchAllRows<OpenInvoiceRow>(
    (from, to) =>
      admin
        .from('invoices')
        .select('id, invoice_no, contact_id, date, due_date, balance')
        .eq('business_id', businessId)
        .not('status', 'in', '(draft,cancelled)')
        .gt('balance', 0.01)
        .order('date', { ascending: true })
        .range(from, to),
    'OPERATOR_OPEN_INVOICES_FAILED',
  );
}

async function loadTodayProfit(admin: Admin, businessId: string, date: string): Promise<ProfitRow[]> {
  return fetchAllRows<ProfitRow>(
    (from, to) =>
      admin
        .from('v_invoice_profit')
        .select('invoice_id, date, status, contact_id, net_sales, cogs')
        .eq('business_id', businessId)
        .eq('date', date)
        .not('status', 'in', '(draft,cancelled)')
        .order('invoice_id')
        .range(from, to),
    'OPERATOR_TODAY_PROFIT_FAILED',
  );
}

async function loadTodayInvoices(admin: Admin, businessId: string, date: string): Promise<TodayInvoiceRow[]> {
  return fetchAllRows<TodayInvoiceRow>(
    (from, to) =>
      admin
        .from('invoices')
        .select('id, invoice_no, contact_id, taxable_total, total, amount_paid, status, contacts(name)')
        .eq('business_id', businessId)
        .eq('date', date)
        .not('status', 'in', '(draft,cancelled)')
        .order('created_at', { ascending: false })
        .range(from, to),
    'OPERATOR_TODAY_INVOICES_FAILED',
  );
}

async function loadOperations(admin: Admin, businessId: string, date: string): Promise<OperationRow[]> {
  const { data, error } = await admin
    .from('ai_operations')
    .select('id, operation_date, kind, status, priority, title, summary, reason, impact_amount, confidence, payload, prepared_docs, approved_at, rejected_at, created_at, updated_at')
    .eq('business_id', businessId)
    .eq('operation_date', date)
    .order('created_at', { ascending: true });
  if (error) throw new AppError(500, 'OPERATOR_OPERATIONS_FAILED', error.message);
  return (data ?? []) as unknown as OperationRow[];
}

async function persistCandidates(
  admin: Admin,
  businessId: string,
  date: string,
  candidates: OperationCandidate[],
): Promise<OperationRow[]> {
  const existing = await loadOperations(admin, businessId, date);
  const byKind = new Map(existing.map((row) => [row.kind, row]));
  const wantedKinds = new Set(candidates.map((candidate) => candidate.kind));

  for (const candidate of candidates) {
    const current = byKind.get(candidate.kind);
    if (current && current.status !== 'pending') continue;

    const values = {
      business_id: businessId,
      operation_date: date,
      kind: candidate.kind,
      status: 'pending' as const,
      priority: candidate.priority,
      title: candidate.title,
      summary: candidate.summary,
      reason: candidate.reason,
      impact_amount: round2(candidate.impactAmount),
      confidence: Math.max(0, Math.min(100, Math.round(candidate.confidence))),
      payload: candidate.payload,
      updated_at: new Date().toISOString(),
    };

    if (current) {
      const { error } = await admin.from('ai_operations').update(values).eq('id', current.id);
      if (error) throw new AppError(500, 'OPERATOR_OPERATION_UPDATE_FAILED', error.message);
    } else {
      const { error } = await admin.from('ai_operations').insert(values);
      if (error) throw new AppError(500, 'OPERATOR_OPERATION_CREATE_FAILED', error.message);
    }
  }

  // A pending suggestion that is no longer valid (for example, stock was
  // replenished manually) should disappear from today's approval queue.
  const stale = existing.filter((row) => row.status === 'pending' && !wantedKinds.has(row.kind));
  if (stale.length) {
    const { error } = await admin
      .from('ai_operations')
      .delete()
      .eq('business_id', businessId)
      .eq('operation_date', date)
      .eq('status', 'pending')
      .in('id', stale.map((row) => row.id));
    if (error) throw new AppError(500, 'OPERATOR_STALE_CLEANUP_FAILED', error.message);
  }

  return loadOperations(admin, businessId, date);
}

async function buildCandidates(admin: Admin, businessId: string, date: string): Promise<OperationCandidate[]> {
  const since = addDays(date, -30);
  const [products, aging, openInvoices, movements, contacts, history] = await Promise.all([
    loadProducts(admin, businessId),
    loadAging(admin, businessId),
    loadOpenInvoices(admin, businessId),
    fetchAllRows<MovementRow>(
      (from, to) =>
        admin
          .from('stock_movements')
          .select('product_id, qty, created_at')
          .eq('business_id', businessId)
          .lt('qty', 0)
          .gte('created_at', `${since}T00:00:00+05:30`)
          .order('created_at')
          .range(from, to),
      'OPERATOR_MOVEMENTS_FAILED',
    ),
    fetchAllRows<ContactRow>(
      (from, to) =>
        admin
          .from('contacts')
          .select('id, type, name, phone')
          .eq('business_id', businessId)
          .eq('is_active', true)
          .order('name')
          .range(from, to),
      'OPERATOR_CONTACTS_FAILED',
    ),
    fetchAllRows<HistoryLineRow>(
      (from, to) =>
        admin
          .from('invoice_items')
          .select('product_id, description, qty, rate, taxable_value, invoices!inner(contact_id, date, status, business_id)')
          .eq('business_id', businessId)
          .eq('invoices.business_id', businessId)
          .not('invoices.status', 'in', '(draft,cancelled)')
          .gte('invoices.date', addDays(date, -180))
          .order('id')
          .range(from, to),
      'OPERATOR_SALES_HISTORY_FAILED',
    ),
  ]);

  const candidates: OperationCandidate[] = [];
  const velocity = new Map<string, number>();
  for (const movement of movements) {
    velocity.set(movement.product_id, (velocity.get(movement.product_id) ?? 0) + Math.abs(Number(movement.qty ?? 0)));
  }

  const lowStock = products
    .filter((product) => Number(product.current_stock ?? 0) <= Number(product.min_stock_alert ?? 0))
    .sort((a, b) => Number(a.current_stock) - Number(b.current_stock));
  if (lowStock.length > 0) {
    const items: RestockItem[] = lowStock.slice(0, 10).map((product) => {
      const sold30 = velocity.get(product.id) ?? 0;
      const daily = sold30 / 30;
      const targetQty = Math.ceil(Math.max(daily * 21, Number(product.min_stock_alert ?? 0) * 1.5));
      const suggestedQty = Math.max(1, targetQty - Number(product.current_stock ?? 0));
      const unitCost = Number(product.avg_cost ?? product.selling_price ?? 0);
      return {
        productId: product.id,
        name: product.name,
        sku: product.sku ?? '',
        unit: product.unit ?? 'pcs',
        onHand: round2(product.current_stock),
        minAlert: round2(product.min_stock_alert),
        unitsSold30d: round2(sold30),
        suggestedQty,
        unitCost: round2(unitCost),
        gstRate: Number(product.gst_rate ?? 0),
        estimatedCost: round2(suggestedQty * unitCost),
        expectedRevenue: round2(suggestedQty * Number(product.selling_price ?? 0)),
      };
    });
    const totalCost = round2(items.reduce((sum, item) => sum + item.estimatedCost, 0));
    const expectedRevenue = round2(items.reduce((sum, item) => sum + item.expectedRevenue, 0));
    const supplier = contacts.find((contact) => contact.type === 'supplier') ?? null;
    const outOfStock = items.filter((item) => item.onHand <= 0).length;
    candidates.push({
      kind: 'restock_purchase',
      priority: outOfStock > 0 ? 'critical' : 'high',
      title: `Restock ${items.length} low-stock item${items.length === 1 ? '' : 's'}`,
      summary: `Buy ${items.reduce((sum, item) => sum + item.suggestedQty, 0)} units for about ${inrText(totalCost)}${supplier ? ` from ${supplier.name}` : ''}.`,
      reason: `${outOfStock > 0 ? `${outOfStock} item${outOfStock === 1 ? ' is' : 's are'} out of stock. ` : ''}Quantities are based on the last 30 days of sales and a 21-day cover target. Expected resale value is ${inrText(expectedRevenue)}.`,
      impactAmount: totalCost,
      confidence: velocity.size ? 88 : 70,
      payload: {
        supplier: supplier ? { id: supplier.id, name: supplier.name, phone: supplier.phone } : null,
        items,
        totalCost,
        expectedRevenue,
        targetDays: 21,
        narrative: `${items.length} products are below reorder level. ${items.slice(0, 3).map((item) => `${item.name} (${item.suggestedQty} ${item.unit})`).join(', ')} are the biggest gaps.`,
      },
    });
  }

  const invoicesByContact = new Map<string, OpenInvoiceRow[]>();
  for (const invoice of openInvoices) {
    const list = invoicesByContact.get(invoice.contact_id) ?? [];
    list.push(invoice);
    invoicesByContact.set(invoice.contact_id, list);
  }
  const followupClients: FollowupClient[] = aging.slice(0, 6).map((row) => {
    const bills = (invoicesByContact.get(row.contact_id) ?? []).slice(0, 4);
    const overdue = Number(row.days_1_30 ?? 0) + Number(row.days_31_60 ?? 0) + Number(row.days_61_90 ?? 0) + Number(row.days_90_plus ?? 0);
    const invoiceText = bills.length
      ? bills.map((bill) => `#${bill.invoice_no} (${inrText(Number(bill.balance ?? 0))})`).join(', ')
      : 'the outstanding invoices';
    return {
      contactId: row.contact_id,
      name: row.party_name,
      phone: row.phone,
      outstanding: round2(Number(row.outstanding ?? 0)),
      overdueDays: Number(row.oldest_days ?? 0),
      invoices: bills.map((bill) => ({
        id: bill.id,
        invoiceNo: bill.invoice_no,
        balance: round2(Number(bill.balance ?? 0)),
        dueDate: bill.due_date,
      })),
      message: `Namaste ${row.party_name}, a gentle reminder that ${invoiceText} is outstanding${overdue > 0 ? ` and now ${row.oldest_days} days overdue` : ''}. Kindly arrange payment or let us know when to expect it. Thank you — ${inrText(Number(row.outstanding ?? 0))} in total.`,
    };
  });
  if (followupClients.length > 0) {
    const totalOutstanding = round2(followupClients.reduce((sum, client) => sum + client.outstanding, 0));
    const overdueTotal = round2(aging.reduce((sum, row) => sum + Number(row.days_1_30 ?? 0) + Number(row.days_31_60 ?? 0) + Number(row.days_61_90 ?? 0) + Number(row.days_90_plus ?? 0), 0));
    candidates.push({
      kind: 'payment_followups',
      priority: overdueTotal > 0 ? 'high' : 'medium',
      title: `Prepare ${followupClients.length} payment follow-up${followupClients.length === 1 ? '' : 's'}`,
      summary: `${inrText(totalOutstanding)} is outstanding${overdueTotal > 0 ? `, including ${inrText(overdueTotal)} overdue` : ''}. Personalised messages are ready.`,
      reason: `The oldest due is ${Math.max(...followupClients.map((client) => client.overdueDays))} days overdue. Approving prepares WhatsApp messages for you to review and send.`,
      impactAmount: totalOutstanding,
      confidence: 94,
      payload: { clients: followupClients, totalOutstanding, overdueTotal },
    });
  }

  // Replenishment invoices: repeat customers whose usual reorder window has
  // arrived get a draft GST invoice based on their own buying pattern. Drafts
  // never touch stock or receivables until the owner issues them.
  const productById = new Map(products.map((product) => [product.id, product]));
  const customerById = new Map(contacts.filter((contact) => contact.type === 'customer').map((contact) => [contact.id, contact]));
  const historyByContact = new Map<string, {
    dates: Set<string>;
    products: Map<string, { name: string; qty: number; revenue: number; orders: Set<string> }>;
  }>();
  for (const line of history) {
    const invoice = Array.isArray(line.invoices) ? line.invoices[0] : line.invoices;
    if (!invoice || invoice.status === 'draft' || invoice.status === 'cancelled') continue;
    const entry = historyByContact.get(invoice.contact_id) ?? { dates: new Set<string>(), products: new Map() };
    entry.dates.add(invoice.date);
    if (line.product_id) {
      const product = entry.products.get(line.product_id) ?? { name: line.description, qty: 0, revenue: 0, orders: new Set<string>() };
      product.qty += Number(line.qty ?? 0);
      product.revenue += Number(line.taxable_value ?? 0);
      product.orders.add(invoice.date);
      entry.products.set(line.product_id, product);
    }
    historyByContact.set(invoice.contact_id, entry);
  }

  const draftClients: DraftInvoiceClient[] = [];
  const rankedCustomers = [...historyByContact.entries()]
    .map(([contactId, entry]) => {
      const dates = [...entry.dates].sort();
      const lastDate = dates[dates.length - 1] ?? date;
      const firstDate = dates[0] ?? lastDate;
      const spanDays = Math.max(daysBetween(firstDate, lastDate), 1);
      const cadence = Math.max(7, Math.round(spanDays / Math.max(dates.length - 1, 1)));
      const revenue = [...entry.products.values()].reduce((sum, product) => sum + product.revenue, 0);
      const daysSince = daysBetween(lastDate, date);
      return { contactId, entry, dates, lastDate, revenue, daysSince, cadence, due: daysSince >= Math.max(7, Math.round(cadence * 0.8)) };
    })
    .filter((customer) => customer.entry.dates.size >= 2 && customer.due)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 2);

  for (const customer of rankedCustomers) {
    const contact = customerById.get(customer.contactId);
    if (!contact) continue;
    const topProducts = [...customer.entry.products.entries()]
      .map(([productId, value]) => ({ productId, ...value }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 3);
    const items = topProducts.map((item) => {
      const product = productById.get(item.productId);
      const orderCount = Math.max(item.orders.size, 1);
      const qty = Math.max(1, Math.ceil(item.qty / orderCount));
      const rate = Number(product?.selling_price ?? item.revenue / Math.max(item.qty, 1));
      const line = computeLine({ qty, rate, gstRate: Number(product?.gst_rate ?? 0) }, false);
      return {
        productId: item.productId,
        name: product?.name ?? item.name,
        qty,
        rate: round2(rate),
        gstRate: Number(product?.gst_rate ?? 0),
        unitCost: round2(Number(product?.avg_cost ?? 0)),
        lineTotal: round2(line.lineTotal),
      };
    });
    if (!items.length) continue;
    const total = round2(items.reduce((sum, item) => sum + item.lineTotal, 0));
    draftClients.push({
      contactId: contact.id,
      name: contact.name,
      phone: contact.phone,
      rationale: `Usually reorders every ~${customer.cadence} days; last invoice was ${customer.daysSince} days ago.`,
      total,
      items,
    });
  }

  if (draftClients.length > 0) {
    const total = round2(draftClients.reduce((sum, client) => sum + client.total, 0));
    candidates.push({
      kind: 'replenishment_invoices',
      priority: 'medium',
      title: `Prepare ${draftClients.length} replenishment invoice${draftClients.length === 1 ? '' : 's'}`,
      summary: `Draft GST invoices worth ${inrText(total)} for repeat customers whose reorder window is due.`,
      reason: `Built from each client's own order history and current selling prices. Drafts stay editable and do not affect stock until issued.`,
      impactAmount: total,
      confidence: 82,
      payload: { clients: draftClients, total },
    });
  }

  return candidates;
}

async function buildSnapshot(admin: Admin, businessId: string) {
  const date = localISODate();
  const [candidates, products, aging, todayProfit, todayInvoices, expensesToday, paymentsToday] = await Promise.all([
    buildCandidates(admin, businessId, date),
    loadProducts(admin, businessId),
    loadAging(admin, businessId),
    loadTodayProfit(admin, businessId, date),
    loadTodayInvoices(admin, businessId, date),
    fetchAllRows<{ amount: number }>(
      (from, to) =>
        admin.from('expenses').select('amount').eq('business_id', businessId).eq('expense_date', date).range(from, to),
      'OPERATOR_TODAY_EXPENSES_FAILED',
    ),
    fetchAllRows<{ amount: number }>(
      (from, to) =>
        admin.from('payments').select('amount').eq('business_id', businessId).eq('kind', 'receipt').eq('paid_on', date).range(from, to),
      'OPERATOR_TODAY_PAYMENTS_FAILED',
    ),
  ]);

  const operations = await persistCandidates(admin, businessId, date, candidates);

  const sales = round2(todayProfit.reduce((sum, row) => sum + Number(row.net_sales ?? 0), 0));
  const cogs = round2(todayProfit.reduce((sum, row) => sum + Number(row.cogs ?? 0), 0));
  const expenses = round2(expensesToday.reduce((sum, row) => sum + Number(row.amount ?? 0), 0));
  const collected = round2(paymentsToday.reduce((sum, row) => sum + Number(row.amount ?? 0), 0));
  const profit = round2(sales - cogs - expenses);
  const totalReceivables = round2(aging.reduce((sum, row) => sum + Number(row.outstanding ?? 0), 0));
  const overdueReceivables = round2(aging.reduce((sum, row) => sum + Number(row.days_1_30 ?? 0) + Number(row.days_31_60 ?? 0) + Number(row.days_61_90 ?? 0) + Number(row.days_90_plus ?? 0), 0));
  const lowStockCount = products.filter((product) => Number(product.current_stock ?? 0) <= Number(product.min_stock_alert ?? 0)).length;
  const stockValue = round2(products.reduce((sum, product) => sum + Number(product.current_stock ?? 0) * Number(product.avg_cost ?? 0), 0));
  const pending = operations.filter((operation) => operation.status === 'pending');
  const approved = operations.filter((operation) => operation.status === 'approved');
  const isEmptyWorkspace = products.length === 0 && aging.length === 0 && todayInvoices.length === 0;
  const marginPct = sales > 0 ? (profit / sales) * 100 : 0;
  const marginScore = sales > 0 ? Math.max(0, Math.min(100, marginPct * 5)) : 55;
  const stockScore = products.length > 0 ? ((products.length - lowStockCount) / products.length) * 100 : 100;
  const collectionScore = totalReceivables > 0 ? ((totalReceivables - overdueReceivables) / totalReceivables) * 100 : 100;
  const healthScore = isEmptyWorkspace ? 60 : Math.max(0, Math.min(100, Math.round(marginScore * 0.3 + stockScore * 0.35 + collectionScore * 0.35)));
  const status = isEmptyWorkspace ? 'watch' : healthScore < 45 || overdueReceivables > totalReceivables * 0.55 ? 'critical' : pending.length > 0 || lowStockCount > 0 || overdueReceivables > 0 ? 'watch' : 'good';
  const topProduct = [...todayProfit].sort((a, b) => Number(b.net_sales) - Number(a.net_sales))[0];
  const topProductName = todayInvoices.find((invoice) => invoice.id === topProduct?.invoice_id);
  const topClient = [...todayInvoices].sort((a, b) => Number(b.taxable_total) - Number(a.taxable_total))[0];
  const oldest = [...aging].sort((a, b) => Number(b.oldest_days) - Number(a.oldest_days))[0];

  const headline = pending.length > 0
    ? `${pending.length} decision${pending.length === 1 ? '' : 's'} ready for your approval`
    : overdueReceivables > 0 && lowStockCount > 0
      ? `${inrText(overdueReceivables)} overdue and ${lowStockCount} item${lowStockCount === 1 ? '' : 's'} low on stock`
      : overdueReceivables > 0
        ? `${inrText(overdueReceivables)} is still overdue`
        : lowStockCount > 0
          ? `${lowStockCount} product${lowStockCount === 1 ? ' needs' : 's need'} restocking`
          : sales > 0 || todayInvoices.length > 0
            ? 'Today is running smoothly'
            : 'Your workspace is ready when you are';
  const summaryParts = [
    sales > 0
      ? `You billed ${inrText(sales)} across ${todayInvoices.length} invoice${todayInvoices.length === 1 ? '' : 's'} today, with ${inrText(profit)} net profit.`
      : 'No sales have been billed yet today.',
    overdueReceivables > 0
      ? `${inrText(overdueReceivables)} is overdue across ${aging.filter((row) => Number(row.oldest_days) > 0).length} client${aging.filter((row) => Number(row.oldest_days) > 0).length === 1 ? '' : 's'}.`
      : 'No overdue receivables.',
    products.length === 0
      ? 'No inventory has been added yet.'
      : lowStockCount > 0
        ? `${lowStockCount} product${lowStockCount === 1 ? ' is' : 's are'} below reorder level.`
        : 'Inventory is above reorder levels.',
    pending.length > 0 ? `I have prepared ${pending.length} action${pending.length === 1 ? '' : 's'} for you.` : '',
  ].filter(Boolean);

  const highlights: string[] = [];
  if (topClient) highlights.push(`${topClient.contacts ? contactName(topClient.contacts) : 'Top client'} was today's largest invoice at ${inrText(Number(topClient.total ?? 0))}.`);
  if (collected > 0) highlights.push(`${inrText(collected)} was collected today.`);
  if (expenses > 0) highlights.push(`Operating expenses today were ${inrText(expenses)}.`);
  if (topProductName) highlights.push(`${topProductName.invoice_no} led today's billed revenue.`);
  if (!highlights.length) highlights.push('No transactions yet — the AI operator is watching demand, dues and stock.');

  const risks: Array<{ level: 'critical' | 'warning' | 'info'; title: string; detail: string }> = [];
  if (overdueReceivables > 0) {
    risks.push({
      level: overdueReceivables > totalReceivables * 0.5 ? 'critical' : 'warning',
      title: `${inrText(overdueReceivables)} overdue`,
      detail: oldest ? `${oldest.party_name} is the oldest due at ${oldest.oldest_days} days.` : 'Prepare follow-ups from the approval queue.',
    });
  }
  if (lowStockCount > 0) {
    risks.push({
      level: 'warning',
      title: `${lowStockCount} low-stock item${lowStockCount === 1 ? '' : 's'}`,
      detail: 'The restock purchase order is ready for approval.',
    });
  }
  if (sales === 0 && todayInvoices.length === 0) {
    risks.push({ level: 'info', title: 'No sales billed today', detail: 'Use the day to clear follow-ups and prepare tomorrow’s stock.' });
  }
  if (pending.length > 0) {
    risks.push({ level: 'info', title: `${pending.length} approval${pending.length === 1 ? '' : 's'} waiting`, detail: 'Approving an action prepares the real document or message.' });
  }

  const prepared = approved
    .filter((operation) => Array.isArray(operation.prepared_docs) && operation.prepared_docs.length > 0)
    .map((operation) => ({
      actionId: operation.id,
      actionTitle: operation.title,
      kind: operation.kind,
      approvedAt: operation.approved_at,
      artifacts: operation.prepared_docs,
    }));

  return {
    generatedAt: new Date().toISOString(),
    date,
    business: { name: 'Your business', currency: 'INR' },
    briefing: {
      headline,
      summary: summaryParts.join(' '),
      healthScore,
      status,
      metrics: {
        todaySales: sales,
        todayProfit: profit,
        todayInvoices: todayInvoices.length,
        collectedToday: collected,
        expensesToday: expenses,
        overdueReceivables,
        totalReceivables,
        lowStockCount,
        stockValue,
        pendingApprovals: pending.length,
        preparedDocs: prepared.reduce((sum, item) => sum + item.artifacts.length, 0),
      },
      highlights: highlights.slice(0, 4),
      risks: risks.slice(0, 4),
    },
    approvals: operations.map((operation) => ({
      id: operation.id,
      kind: operation.kind,
      title: operation.title,
      summary: operation.summary,
      reason: operation.reason,
      status: operation.status,
      priority: operation.priority,
      impactAmount: round2(Number(operation.impact_amount ?? 0)),
      confidence: Number(operation.confidence ?? 80),
      payload: operation.payload ?? {},
      preparedDocs: Array.isArray(operation.prepared_docs) ? operation.prepared_docs : [],
      createdAt: operation.created_at,
      approvedAt: operation.approved_at,
    })),
    prepared,
  };
}

async function buildDayReport(admin: Admin, businessId: string, date: string) {
  const yesterday = addDays(date, -1);
  const [profit, expenses, payments, invoices, operations, aging, products, yesterdayProfit, yesterdayExpenses] = await Promise.all([
    loadTodayProfit(admin, businessId, date),
    fetchAllRows<{ amount: number }>(
      (from, to) =>
        admin.from('expenses').select('amount').eq('business_id', businessId).eq('expense_date', date).range(from, to),
      'OPERATOR_REPORT_EXPENSES_FAILED',
    ),
    fetchAllRows<{ amount: number }>(
      (from, to) =>
        admin.from('payments').select('amount').eq('business_id', businessId).eq('kind', 'receipt').eq('paid_on', date).range(from, to),
      'OPERATOR_REPORT_PAYMENTS_FAILED',
    ),
    loadTodayInvoices(admin, businessId, date),
    loadOperations(admin, businessId, date),
    loadAging(admin, businessId),
    loadProducts(admin, businessId),
    loadTodayProfit(admin, businessId, yesterday),
    fetchAllRows<{ amount: number }>(
      (from, to) =>
        admin.from('expenses').select('amount').eq('business_id', businessId).eq('expense_date', yesterday).range(from, to),
      'OPERATOR_REPORT_YESTERDAY_EXPENSES_FAILED',
    ),
  ]);

  const lines = await fetchAllRows<{
    description: string;
    qty: number;
    taxable_value: number;
    invoices: { id: string; status: string; date: string } | Array<{ id: string; status: string; date: string }> | null;
  }>(
    (from, to) =>
      admin
        .from('invoice_items')
        .select('description, qty, taxable_value, invoices!inner(id, status, date, business_id)')
        .eq('business_id', businessId)
        .eq('invoices.business_id', businessId)
        .eq('invoices.date', date)
        .not('invoices.status', 'in', '(draft,cancelled)')
        .order('id')
        .range(from, to),
    'OPERATOR_REPORT_LINES_FAILED',
  );

  const sales = round2(profit.reduce((sum, row) => sum + Number(row.net_sales ?? 0), 0));
  const cogs = round2(profit.reduce((sum, row) => sum + Number(row.cogs ?? 0), 0));
  const expenseTotal = round2(expenses.reduce((sum, row) => sum + Number(row.amount ?? 0), 0));
  const netProfit = round2(sales - cogs - expenseTotal);
  const collected = round2(payments.reduce((sum, row) => sum + Number(row.amount ?? 0), 0));
  const yesterdaySales = round2(yesterdayProfit.reduce((sum, row) => sum + Number(row.net_sales ?? 0), 0));
  const salesChangePct = yesterdaySales > 0 ? round2(((sales - yesterdaySales) / yesterdaySales) * 100) : null;
  const totalReceivables = round2(aging.reduce((sum, row) => sum + Number(row.outstanding ?? 0), 0));
  const overdueReceivables = round2(aging.reduce((sum, row) => sum + Number(row.days_1_30 ?? 0) + Number(row.days_31_60 ?? 0) + Number(row.days_61_90 ?? 0) + Number(row.days_90_plus ?? 0), 0));
  const lowStockCount = products.filter((product) => Number(product.current_stock ?? 0) <= Number(product.min_stock_alert ?? 0)).length;
  const approved = operations.filter((operation) => operation.status === 'approved');
  const rejected = operations.filter((operation) => operation.status === 'rejected');
  const pending = operations.filter((operation) => operation.status === 'pending');
  const preparedDocs = approved.flatMap((operation) => Array.isArray(operation.prepared_docs) ? operation.prepared_docs : []);

  const productMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const line of lines) {
    const entry = productMap.get(line.description) ?? { name: line.description, qty: 0, revenue: 0 };
    entry.qty += Number(line.qty ?? 0);
    entry.revenue += Number(line.taxable_value ?? 0);
    productMap.set(line.description, entry);
  }
  const topProducts = [...productMap.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 4)
    .map((product) => ({ name: product.name, units: round2(product.qty), revenue: round2(product.revenue) }));

  const clientMap = new Map<string, { name: string; amount: number }>();
  for (const invoice of invoices) {
    const name = contactName(invoice.contacts);
    const entry = clientMap.get(name) ?? { name, amount: 0 };
    entry.amount += Number(invoice.taxable_total ?? 0);
    clientMap.set(name, entry);
  }
  const topClients = [...clientMap.values()].sort((a, b) => b.amount - a.amount).slice(0, 3).map((client) => ({ name: client.name, amount: round2(client.amount) }));

  const headline = sales > 0
    ? `${inrText(sales)} billed, ${inrText(netProfit)} net profit`
    : 'A quiet sales day — collections and preparation still moved forward';
  const summary = sales > 0
    ? `Today closed with ${inrText(sales)} in net sales across ${invoices.length} invoice${invoices.length === 1 ? '' : 's'}. After ${inrText(expenseTotal)} in operating expenses, net profit was ${inrText(netProfit)}. ${collected > 0 ? `${inrText(collected)} was collected.` : 'No payments were recorded.'}`
    : `No sales were billed today. ${collected > 0 ? `${inrText(collected)} was collected and ` : ''}${inrText(expenseTotal)} was spent on operating expenses. The approval queue is ready for tomorrow.`;

  const highlights: string[] = [];
  if (topProducts[0]) highlights.push(`${topProducts[0].name} was the top seller at ${inrText(topProducts[0].revenue)}.`);
  if (topClients[0]) highlights.push(`${topClients[0].name} was the largest client today.`);
  if (approved.length) highlights.push(`${approved.length} AI operation${approved.length === 1 ? '' : 's'} approved and ${preparedDocs.length} document${preparedDocs.length === 1 ? '' : 's'} prepared.`);
  if (salesChangePct !== null) highlights.push(`Sales were ${Math.abs(salesChangePct)}% ${salesChangePct >= 0 ? 'higher' : 'lower'} than yesterday.`);
  if (!highlights.length) highlights.push('No sales or approvals today. Tomorrow’s briefing will prioritise demand and collections.');

  const tomorrow: string[] = [];
  if (pending.length) tomorrow.push(`Approve ${pending.length} pending AI action${pending.length === 1 ? '' : 's'}.`);
  if (overdueReceivables > 0) tomorrow.push(`Collect ${inrText(overdueReceivables)} in overdue receivables.`);
  if (lowStockCount > 0) tomorrow.push(`Replenish ${lowStockCount} low-stock product${lowStockCount === 1 ? '' : 's'}.`);
  if (!tomorrow.length) tomorrow.push('Keep monitoring demand and review tomorrow’s morning briefing.');

  return {
    date,
    generatedAt: new Date().toISOString(),
    headline,
    summary,
    metrics: {
      sales,
      cogs,
      expenses: expenseTotal,
      netProfit,
      collected,
      invoices: invoices.length,
      unitsSold: round2(lines.reduce((sum, line) => sum + Number(line.qty ?? 0), 0)),
      salesChangePct,
      totalReceivables,
      overdueReceivables,
      lowStockCount,
    },
    topProducts,
    topClients,
    operations: {
      approved: approved.length,
      rejected: rejected.length,
      pending: pending.length,
      preparedDocs: preparedDocs.length,
    },
    highlights: highlights.slice(0, 5),
    tomorrow: tomorrow.slice(0, 4),
    preparedDocs,
  };
}

async function approveRestock(
  admin: Admin,
  businessId: string,
  operation: OperationRow,
): Promise<Artifact[]> {
  const payload = operation.payload as {
    supplier?: { id?: string; name?: string; phone?: string | null } | null;
    items?: RestockItem[];
    totalCost?: number;
    narrative?: string;
  };
  const items = Array.isArray(payload.items) ? payload.items : [];
  if (!items.length) return [];
  const supplierId = payload.supplier?.id;
  const draftText = [
    `Purchase order draft — ${localISODate()}`,
    `Supplier: ${payload.supplier?.name ?? 'Not selected'}`,
    ...items.map((item) => `${item.name}: ${item.suggestedQty} ${item.unit} @ ${inrText(item.unitCost)}`),
    `Estimated pre-tax total: ${inrText(Number(payload.totalCost ?? 0))}`,
    'PO total includes GST.',
  ].join('\n');

  if (!supplierId) {
    return [{
      kind: 'purchase_order',
      label: 'Draft purchase order (supplier not set)',
      number: null,
      amount: round2(Number(payload.totalCost ?? 0)),
      body: draftText,
    }];
  }

  const { data: supplier } = await admin
    .from('contacts')
    .select('id, name, phone')
    .eq('id', supplierId)
    .eq('business_id', businessId)
    .eq('type', 'supplier')
    .maybeSingle();
  if (!supplier) {
    return [{
      kind: 'purchase_order',
      label: 'Draft purchase order (supplier not set)',
      number: null,
      amount: round2(Number(payload.totalCost ?? 0)),
      body: draftText,
    }];
  }

  const computed = items.map((item) => {
    const line = computeLine({ qty: item.suggestedQty, rate: item.unitCost, gstRate: item.gstRate ?? 0, unitCost: item.unitCost }, false);
    return { item, line };
  });
  const taxableTotal = round2(computed.reduce((sum, row) => sum + row.line.taxableValue, 0));
  const taxTotal = round2(computed.reduce((sum, row) => sum + row.line.tax, 0));
  const cgst = round2(computed.reduce((sum, row) => sum + row.line.cgst, 0));
  const sgst = round2(computed.reduce((sum, row) => sum + row.line.sgst, 0));
  const total = round2(computed.reduce((sum, row) => sum + row.line.lineTotal, 0));
  const docNo = await nextDocNo(admin, businessId, 'PUR');
  const { data: purchase, error } = await admin
    .from('purchases')
    .insert({
      business_id: businessId,
      contact_id: supplierId,
      bill_no: docNo,
      date: localISODate(),
      due_date: addDays(localISODate(), 15),
      status: 'draft',
      subtotal: taxableTotal,
      taxable_total: taxableTotal,
      cgst_total: cgst,
      sgst_total: sgst,
      tax_total: taxTotal,
      total,
      amount_paid: 0,
      balance: total,
      notes: `AI operator purchase order approved from ${operation.title}. ${payload.narrative ?? ''}`.trim(),
    })
    .select('id, bill_no')
    .maybeSingle();
  if (error || !purchase) throw new AppError(500, 'OPERATOR_PO_CREATE_FAILED', error?.message ?? 'Could not create purchase order.');

  const { error: itemsError } = await admin.from('purchase_items').insert(
    computed.map(({ item, line }) => ({
      business_id: businessId,
      purchase_id: purchase.id,
      product_id: item.productId,
      description: item.name,
      qty: item.suggestedQty,
      unit: item.unit,
      rate: item.unitCost,
      discount_pct: 0,
      discount_amount: 0,
      taxable_value: line.taxableValue,
      gst_rate: item.gstRate ?? 0,
      cgst_amount: line.cgst,
      sgst_amount: line.sgst,
      igst_amount: line.igst,
      tax_amount: line.tax,
      line_total: line.lineTotal,
      landed_unit_cost: item.unitCost,
    })),
  );
  if (itemsError) throw new AppError(500, 'OPERATOR_PO_ITEMS_FAILED', itemsError.message);

  return [{
    kind: 'purchase_order',
    id: purchase.id,
    label: `Purchase order ${purchase.bill_no}`,
    number: purchase.bill_no,
    amount: total,
    body: draftText,
    meta: { supplier: supplier.name },
  }];
}

async function approveFollowups(operation: OperationRow): Promise<Artifact[]> {
  const payload = operation.payload as { clients?: FollowupClient[] };
  const clients = Array.isArray(payload.clients) ? payload.clients : [];
  return clients.map((client) => ({
    kind: 'message' as const,
    id: client.contactId,
    label: `Follow-up for ${client.name}`,
    amount: client.outstanding,
    body: client.message,
    phone: client.phone,
    href: client.phone ? `https://wa.me/${client.phone.replace(/\D/g, '')}?text=${encodeURIComponent(client.message)}` : null,
    meta: { overdueDays: client.overdueDays, invoices: client.invoices },
  }));
}

async function approveDraftInvoices(
  admin: Admin,
  businessId: string,
  operation: OperationRow,
): Promise<Artifact[]> {
  const payload = operation.payload as { clients?: DraftInvoiceClient[] };
  const clients = Array.isArray(payload.clients) ? payload.clients : [];
  const artifacts: Artifact[] = [];

  for (const client of clients) {
    if (!client.contactId || !client.items.length) continue;
    const { data: contact } = await admin
      .from('contacts')
      .select('id, name')
      .eq('id', client.contactId)
      .eq('business_id', businessId)
      .eq('type', 'customer')
      .maybeSingle();
    if (!contact) continue;

    const computed = client.items.map((item) => {
      const line = computeLine({ qty: item.qty, rate: item.rate, gstRate: item.gstRate, unitCost: item.unitCost ?? 0 }, false);
      return { item, line };
    });
    const taxableTotal = round2(computed.reduce((sum, row) => sum + row.line.taxableValue, 0));
    const taxTotal = round2(computed.reduce((sum, row) => sum + row.line.tax, 0));
    const total = round2(computed.reduce((sum, row) => sum + row.line.lineTotal, 0));
    const docNo = await nextDocNo(admin, businessId, 'INV');
    const { data: invoice, error } = await admin
      .from('invoices')
      .insert({
        business_id: businessId,
        invoice_no: docNo,
        contact_id: client.contactId,
        date: localISODate(),
        due_date: addDays(localISODate(), 15),
        status: 'draft',
        subtotal: taxableTotal,
        taxable_total: taxableTotal,
        tax_total: taxTotal,
        total,
        amount_paid: 0,
        balance: total,
        notes: `AI operator draft replenishment invoice. ${client.rationale}`,
      })
      .select('id, invoice_no')
      .maybeSingle();
    if (error || !invoice) throw new AppError(500, 'OPERATOR_INVOICE_CREATE_FAILED', error?.message ?? 'Could not create draft invoice.');

    const { error: itemsError } = await admin.from('invoice_items').insert(
      computed.map(({ item, line }) => ({
        business_id: businessId,
        invoice_id: invoice.id,
        product_id: item.productId,
        description: item.name,
        qty: item.qty,
        unit: 'pcs',
        rate: item.rate,
        discount_pct: 0,
        discount_amount: 0,
        taxable_value: line.taxableValue,
        gst_rate: item.gstRate,
        cgst_amount: line.cgst,
        sgst_amount: line.sgst,
        igst_amount: line.igst,
        tax_amount: line.tax,
        line_total: line.lineTotal,
        unit_cost: item.unitCost ?? 0,
      })),
    );
    if (itemsError) throw new AppError(500, 'OPERATOR_INVOICE_ITEMS_FAILED', itemsError.message);

    artifacts.push({
      kind: 'draft_invoice',
      id: invoice.id,
      label: `Draft invoice for ${client.name}`,
      number: invoice.invoice_no,
      amount: total,
      meta: { rationale: client.rationale, items: client.items },
    });
  }

  return artifacts;
}

aiOperatorRouter.get('/operator', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const snapshot = await buildSnapshot(requireAdminClient(), ctx.businessId);
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

aiOperatorRouter.post(
  '/operator/actions/:id/approve',
  requireAuth,
  requireBusiness,
  requireRole('owner', 'admin'),
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const admin = requireAdminClient();
      const id = requireUuid(req.params.id, 'action id');
      const { data, error } = await admin
        .from('ai_operations')
        .select('id, operation_date, kind, status, priority, title, summary, reason, impact_amount, confidence, payload, prepared_docs, approved_at, rejected_at, created_at, updated_at')
        .eq('id', id)
        .eq('business_id', ctx.businessId)
        .maybeSingle();
      if (error) throw new AppError(500, 'OPERATOR_ACTION_LOOKUP_FAILED', error.message);
      if (!data) throw new AppError(404, 'OPERATOR_ACTION_NOT_FOUND', 'This AI action no longer exists.');
      const operation = data as unknown as OperationRow;
      if (operation.status !== 'pending') {
        throw new AppError(409, 'OPERATOR_ACTION_ALREADY_HANDLED', 'This action has already been approved or rejected.');
      }

      let preparedDocs: Artifact[] = [];
      if (operation.kind === 'restock_purchase') preparedDocs = await approveRestock(admin, ctx.businessId, operation);
      if (operation.kind === 'payment_followups') preparedDocs = await approveFollowups(operation);
      if (operation.kind === 'replenishment_invoices') preparedDocs = await approveDraftInvoices(admin, ctx.businessId, operation);

      const { error: updateError } = await admin
        .from('ai_operations')
        .update({
          status: 'approved',
          prepared_docs: preparedDocs,
          approved_by: ctx.userId,
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', operation.id)
        .eq('business_id', ctx.businessId);
      if (updateError) throw new AppError(500, 'OPERATOR_ACTION_APPROVE_FAILED', updateError.message);

      res.json({ ok: true, preparedDocs, snapshot: await buildSnapshot(admin, ctx.businessId) });
    } catch (err) {
      next(err);
    }
  },
);

aiOperatorRouter.post(
  '/operator/actions/:id/reject',
  requireAuth,
  requireBusiness,
  requireRole('owner', 'admin'),
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const admin = requireAdminClient();
      const id = requireUuid(req.params.id, 'action id');
      const { data, error } = await admin
        .from('ai_operations')
        .update({
          status: 'rejected',
          rejected_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('business_id', ctx.businessId)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();
      if (error) throw new AppError(500, 'OPERATOR_ACTION_REJECT_FAILED', error.message);
      if (!data) throw new AppError(409, 'OPERATOR_ACTION_ALREADY_HANDLED', 'This action has already been approved or rejected.');
      res.json({ ok: true, snapshot: await buildSnapshot(admin, ctx.businessId) });
    } catch (err) {
      next(err);
    }
  },
);

const reportQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).strict();

aiOperatorRouter.get(
  '/operator/report',
  requireAuth,
  requireBusiness,
  validateQuery(reportQuerySchema),
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const date = (res.locals.query as z.infer<typeof reportQuerySchema>).date ?? localISODate();
      const report = await buildDayReport(requireAdminClient(), ctx.businessId, date);
      res.json(report);
    } catch (err) {
      next(err);
    }
  },
);
