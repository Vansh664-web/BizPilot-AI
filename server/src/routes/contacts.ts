import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody, validateQuery } from '../middleware/validate';
import { fetchAllRows } from '../lib/paginate';
import { localISODate } from '../lib/date';
import { round2 } from '../lib/money';
import { clientChunk, indexAsync } from '../services/ragService';

const contactSchema = z.object({
  type: z.enum(['customer', 'supplier']),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(20).nullable().optional(),
  whatsapp: z.string().trim().max(20).nullable().optional(),
  email: z.string().trim().toLowerCase().email().max(160).nullable().optional(),
  gstin: z.string().trim().max(30).nullable().optional(),
  state: z.string().trim().max(60).nullable().optional(),
  address: z.string().trim().max(200).nullable().optional(),
  company_name: z.string().trim().max(120).nullable().optional(),
  category: z.enum(['Wholesaler', 'Retailer', 'Distributor', 'Direct']).default('Retailer'),
  payment_terms: z.enum(['Net 15', 'Net 30', 'Immediate']).default('Net 30'),
  credit_limit: z.number().gte(0).max(100_000_000).default(0),
});

const contactListSchema = z.object({
  type: z.enum(['customer', 'supplier', 'all']).default('all'),
});

export const contactsRouter = Router();

interface BalanceRow {
  contact_id: string;
  receivable: number | null;
  payable: number | null;
  sales_total: number | null;
  sales_paid: number | null;
  purchase_total: number | null;
  purchase_paid: number | null;
  oldest_receivable_days: number | null;
  oldest_payable_days: number | null;
  last_order_date: string | null;
}

/** List contacts, optionally filtered by type, with business-scoped balances. */
contactsRouter.get('/', requireAuth, requireBusiness, validateQuery(contactListSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const q = res.locals.query as z.infer<typeof contactListSchema>;

    let query = admin
      .from('contacts')
      .select('id, type, name, phone, whatsapp, email, gstin, state, billing_address, company_name, category, payment_terms, credit_limit, last_order_date, total_lifetime_value')
      .eq('business_id', ctx.businessId)
      .order('name', { ascending: true });
    if (q.type !== 'all') query = query.eq('type', q.type);

    const contacts = await fetchAllRows<Record<string, unknown>>(
      (from, to) => query.range(from, to),
      'CONTACTS_LIST_FAILED',
    );
    const balances = await fetchAllRows<BalanceRow>(
      (from, to) =>
        admin
          .from('v_party_balances')
          .select('contact_id, receivable, payable, sales_total, sales_paid, purchase_total, purchase_paid, oldest_receivable_days, oldest_payable_days, last_order_date')
          .eq('business_id', ctx.businessId)
          .order('contact_id', { ascending: true })
          .range(from, to),
      'CONTACT_BALANCES_FAILED',
    );
    const byContact = new Map(balances.map((b) => [b.contact_id, b]));

    const rows = contacts.map((r) => {
      const bal = byContact.get(String(r.id));
      const receivable = Number(bal?.receivable ?? 0);
      const payable = Number(bal?.payable ?? 0);
      const salesTotal = Number(bal?.sales_total ?? 0);
      const purchaseTotal = Number(bal?.purchase_total ?? 0);
      const isSupplier = r.type === 'supplier';
      return {
        ...r,
        address: r.billing_address ?? null,
        receivable,
        payable,
        balance_value: isSupplier ? purchaseTotal : salesTotal,
        paid: isSupplier ? Number(bal?.purchase_paid ?? 0) : Number(bal?.sales_paid ?? 0),
        outstanding: isSupplier ? payable : receivable,
        oldest_days: isSupplier
          ? Number(bal?.oldest_payable_days ?? 0)
          : Number(bal?.oldest_receivable_days ?? 0),
        last_order_date: bal?.last_order_date ?? null,
        total_lifetime_value: round2(isSupplier ? purchaseTotal : salesTotal),
      };
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

/** Quick-add: create a customer or supplier inside this business only. */
contactsRouter.post('/', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), validateBody(contactSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const body = req.body as z.infer<typeof contactSchema>;
    const { data, error } = await admin
      .from('contacts')
      .insert({
        business_id: ctx.businessId,
        type: body.type,
        name: body.name,
        phone: body.phone || null,
        whatsapp: body.whatsapp || body.phone || null,
        email: body.email || null,
        gstin: body.gstin || null,
        state: body.state || null,
        billing_address: body.address || null,
        company_name: body.company_name || null,
        category: body.category,
        payment_terms: body.payment_terms,
        credit_limit: body.credit_limit,
      })
      .select('id, type, name, phone, whatsapp, email, gstin, state, company_name, category, payment_terms, credit_limit')
      .maybeSingle();
    if (error || !data) throw new AppError(500, 'CONTACT_CREATE_FAILED', error?.message ?? 'Could not create contact.');
    indexAsync(ctx.businessId, [clientChunk({ ...body, id: data.id })]);
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
});

/** Full 360° client profile: history, ledger, favourites and churn risk. */
contactsRouter.get('/:id', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const id = req.params.id as string;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid client id.');
    }

    const { data: contact } = await admin
      .from('contacts')
      .select('id, type, name, company_name, category, phone, whatsapp, email, gstin, state, billing_address, address:billing_address, credit_limit, payment_terms, created_at')
      .eq('id', id)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (!contact) throw new AppError(404, 'CONTACT_NOT_FOUND', 'Client not found.');

    const isSupplier = contact.type === 'supplier';
    const table = isSupplier ? 'purchases' : 'invoices';
    const itemsTable = isSupplier ? 'purchase_items' : 'invoice_items';
    const docNo = isSupplier ? 'bill_no' : 'invoice_no';

    const docs = await fetchAllRows<Record<string, unknown>>(
      (from, to) =>
        admin
          .from(table)
          .select(`id, ${docNo}, date, due_date, subtotal, taxable_total, tax_total, total, amount_paid, balance, status`)
          .eq('business_id', ctx.businessId)
          .eq('contact_id', id)
          .order('date', { ascending: false })
          .range(from, to),
      'CLIENT_HISTORY_FAILED',
    );
    const docIds = docs.map((d) => String(d.id));
    const items = docIds.length
      ? await fetchAllRows<Record<string, unknown>>(
          (from, to) =>
            admin
              .from(itemsTable)
              .select(`id, ${isSupplier ? 'purchase_id' : 'invoice_id'}, product_id, description, qty, unit, rate, discount_pct, taxable_value, gst_rate, tax_amount, line_total`)
              .eq('business_id', ctx.businessId)
              .in(isSupplier ? 'purchase_id' : 'invoice_id', docIds)
              .order('id', { ascending: true })
              .range(from, to),
          'CLIENT_ITEMS_FAILED',
        )
      : [];
    const parentField = isSupplier ? 'purchase_id' : 'invoice_id';
    const payments = await fetchAllRows<Record<string, unknown>>(
      (from, to) =>
        admin
          .from('payments')
          .select(`id, amount, paid_on, mode, kind, reference, doc_id:${parentField}`)
          .eq('business_id', ctx.businessId)
          .eq('contact_id', id)
          .order('paid_on', { ascending: false })
          .range(from, to),
      'CLIENT_LEDGER_FAILED',
    );
    const itemsByDoc = new Map<string, Array<Record<string, unknown>>>();
    for (const item of items) {
      const docId = String(item[parentField] ?? '');
      if (!docId) continue;
      const list = itemsByDoc.get(docId) ?? [];
      list.push({
        ...item,
        product_name: String(item.description ?? 'Product'),
        qty: Number(item.qty ?? 0),
        rate: Number(item.rate ?? 0),
        taxable_value: Number(item.taxable_value ?? 0),
        line_total: Number(item.line_total ?? 0),
      });
      itemsByDoc.set(docId, list);
    }

    const favorites = new Map<string, { name: string; qty: number; revenue: number; orders: number }>();
    for (const list of itemsByDoc.values()) {
      const seenInDoc = new Set<string>();
      for (const item of list) {
        const pid = String(item.product_id ?? item.description ?? 'unknown');
        const cur = favorites.get(pid) ?? {
          name: String(item.product_name ?? 'Product'),
          qty: 0,
          revenue: 0,
          orders: 0,
        };
        cur.qty += Number(item.qty ?? 0);
        cur.revenue += Number(item.taxable_value ?? 0);
        if (!seenInDoc.has(pid)) { cur.orders += 1; seenInDoc.add(pid); }
        favorites.set(pid, cur);
      }
    }
    const allProducts = [...favorites.values()]
      .sort((a, b) => b.qty - a.qty)
      .map((p) => ({
        ...p,
        qty: round2(p.qty),
        revenue: round2(p.revenue),
        avgOrderValue: p.orders ? round2(p.revenue / p.orders) : 0,
      }));
    const enrichedDocs = docs.slice(0, 25).map((d) => ({
      ...d,
      items: itemsByDoc.get(String(d.id)) ?? [],
      itemCount: (itemsByDoc.get(String(d.id)) ?? []).length,
    }));

    const total = docs.reduce((a, d) => a + Number(d.total ?? 0), 0);
    const lastOrder = docs.length ? String(docs[0].date ?? '') : null;
    const daysSince = lastOrder
      ? Math.floor((Date.now() - new Date(`${lastOrder}T00:00:00`).getTime()) / 86_400_000)
      : 999;

    // Payment punctuality: for settled documents, compare the last payment date
    // against the due date. Positive = paid late, 0 = on time or early.
    const lastPaidByDoc = new Map<string, string>();
    for (const p of payments) {
      const docId = String(p.doc_id ?? '');
      const paidOn = p.paid_on ? String(p.paid_on) : '';
      if (!docId || !paidOn) continue;
      const current = lastPaidByDoc.get(docId);
      if (!current || paidOn > current) lastPaidByDoc.set(docId, paidOn);
    }
    let lateDaysSum = 0;
    let paymentsAnalyzed = 0;
    let onTimePayments = 0;
    for (const d of docs) {
      if (Number(d.balance ?? 0) > 0.01) continue;
      const due = d.due_date ? String(d.due_date) : '';
      const paidOn = lastPaidByDoc.get(String(d.id));
      if (!due || !paidOn) continue;
      const daysLate = Math.floor(
        (new Date(`${paidOn}T00:00:00`).getTime() - new Date(`${due}T00:00:00`).getTime()) / 86_400_000,
      );
      lateDaysSum += Math.max(0, daysLate);
      paymentsAnalyzed += 1;
      if (daysLate <= 0) onTimePayments += 1;
    }
    const todayISO = localISODate();
    const overdueDocs = docs.filter(
      (d) => Number(d.balance ?? 0) > 0.01 && d.due_date && String(d.due_date) < todayISO,
    );
    const overdueDocuments = overdueDocs.length;
    const oldestOverdueDays = overdueDocs.reduce((max, d) => {
      const days = Math.floor(
        (new Date(`${todayISO}T00:00:00`).getTime() - new Date(`${String(d.due_date)}T00:00:00`).getTime()) /
          86_400_000,
      );
      return Math.max(max, days);
    }, 0);

    res.json({
      contact,
      history: enrichedDocs,
      ledger: payments.slice(0, 25),
      favoriteSkus: allProducts.slice(0, 5),
      allProducts,
      averageOrderValue: docs.length ? round2(total / docs.length) : 0,
      lifetimeValue: round2(total),
      lastOrderDate: lastOrder,
      churnRisk: daysSince >= 30 ? 'high' : daysSince >= 15 ? 'medium' : 'low',
      daysSinceLastOrder: daysSince === 999 ? null : daysSince,
      averageDaysLate: paymentsAnalyzed ? Math.round((lateDaysSum / paymentsAnalyzed) * 10) / 10 : null,
      paymentsAnalyzed,
      onTimePayments,
      overdueDocuments,
      oldestOverdueDays,
    });
  } catch (err) {
    next(err);
  }
});
