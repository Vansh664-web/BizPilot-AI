import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { localISODate } from '../lib/date';
import { computeLine, round2, round4 } from '../lib/money';
import { indexAsync, transactionChunk } from '../services/ragService';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody, validateQuery } from '../middleware/validate';

const VALID_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const listSchema = z
  .object({
    type: z.enum(['all', 'sale', 'purchase']).default('all'),
    limit: z.coerce.number().int().min(1).max(200).default(100),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

const createSchema = z.object({
  type: z.enum(['sale', 'purchase']),
  contact_id: z.string().refine((v) => VALID_UUID.test(v), 'contact_id must be a UUID'),
  items: z
    .array(
      z.object({
        product_id: z.string().refine((v) => VALID_UUID.test(v), 'product_id must be a UUID'),
        qty: z.number().gt(0).max(1_000_000),
        unit_price: z.number().gte(0).max(1_000_000),
        discount_pct: z.number().gte(0).lte(100).default(0),
        gst_rate: z.number().gte(0).lte(28).default(0),
      }),
    )
    .min(1)
    .max(500),
  transport_cost: z.number().gte(0).max(1_000_000).default(0),
  discount: z.number().gte(0).max(1_000_000).default(0),
  notes: z.string().trim().max(4000).nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  paid_amount: z.number().gte(0).max(1_000_000).default(0),
});

function contactName(value: unknown): string | null {
  if (Array.isArray(value)) return (value[0] as { name?: string } | undefined)?.name ?? null;
  return (value as { name?: string } | null)?.name ?? null;
}

function statusForTotal(total: number, amountPaid: number): 'paid' | 'partial' | 'sent' {
  if (total > 0 && amountPaid >= round2(total)) return 'paid';
  if (amountPaid > 0) return 'partial';
  return 'sent';
}

async function nextDocNo(admin: ReturnType<typeof requireAdminClient>, businessId: string, kind: string): Promise<string> {
  const { data, error } = await admin.rpc('fn_next_doc_no', { p_business_id: businessId, p_kind: kind });
  if (error || !data) throw new AppError(500, 'DOC_NO_FAILED', `Could not allocate ${kind} number.`);
  return data;
}

async function getProducts(admin: ReturnType<typeof requireAdminClient>, businessId: string, ids: string[]) {
  const { data, error } = await admin
    .from('products')
    .select('id, name, sku, unit, hsn_code, gst_rate, purchase_price, selling_price, avg_cost')
    .eq('business_id', businessId)
    .in('id', ids);
  if (error) throw new AppError(500, 'PRODUCTS_FETCH_FAILED', error.message);
  return new Map((data ?? []).map((p) => [p.id, p]));
}

/** A contact id from the body is never trusted until it resolves in this business. */
async function requireContact(
  admin: ReturnType<typeof requireAdminClient>,
  businessId: string,
  contactId: string,
  type: 'customer' | 'supplier',
) {
  const { data, error } = await admin
    .from('contacts')
    .select('id, type, name')
    .eq('id', contactId)
    .eq('business_id', businessId)
    .maybeSingle();
  if (error) throw new AppError(500, 'CONTACT_LOOKUP_FAILED', error.message);
  if (!data || data.type !== type) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', `Select an active ${type} from this business.`);
  }
  return data;
}

export const transactionsRouter = Router();

transactionsRouter.get('/', requireAuth, requireBusiness, validateQuery(listSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const q = res.locals.query as z.infer<typeof listSchema>;
    const [invoices, purchases] = await Promise.all([
      admin
        .from('invoices')
        .select('id, invoice_no, contact_id, date, due_date, status, subtotal, discount_total, taxable_total, tax_total, total, amount_paid, balance, notes, created_at, contacts(name, phone, gstin)')
        .eq('business_id', ctx.businessId)
        .order('created_at', { ascending: false })
        .range(q.offset, q.offset + q.limit - 1),
      admin
        .from('purchases')
        .select('id, bill_no, contact_id, date, due_date, status, subtotal, freight_inward, discount_total, taxable_total, tax_total, total, amount_paid, balance, notes, created_at, contacts(name, phone, gstin)')
        .eq('business_id', ctx.businessId)
        .order('created_at', { ascending: false })
        .range(q.offset, q.offset + q.limit - 1),
    ]);
    if (invoices.error || purchases.error) {
      throw new AppError(500, 'TRANSACTIONS_LIST_FAILED', invoices.error?.message ?? purchases.error?.message ?? 'Failed to list transactions.');
    }
    const typeFilter = q.type === 'all' ? null : q.type;
    const saleRows = ((invoices.data ?? []) as Array<Record<string, unknown>>)
      .filter((r) => (typeFilter ? 'sale' === typeFilter : true))
      .map((r) => ({
        type: 'sale' as const,
        id: r.id,
        invoice_number: r.invoice_no,
        contact_id: r.contact_id,
        contact_name: contactName(r.contacts),
        date: r.date,
        due_date: r.due_date,
        status: r.status,
        total: Number(r.total ?? 0),
        amount_paid: Number(r.amount_paid ?? 0),
        balance: Number(r.balance ?? 0),
        created_at: r.created_at,
      }));
    const purchaseRows = ((purchases.data ?? []) as Array<Record<string, unknown>>)
      .filter((r) => (typeFilter ? 'purchase' === typeFilter : true))
      .map((r) => ({
        type: 'purchase' as const,
        id: r.id,
        invoice_number: r.bill_no,
        contact_id: r.contact_id,
        contact_name: contactName(r.contacts),
        date: r.date,
        due_date: r.due_date,
        status: r.status,
        total: Number(r.total ?? 0),
        amount_paid: Number(r.amount_paid ?? 0),
        balance: Number(r.balance ?? 0),
        created_at: r.created_at,
      }));
    const rows = ([...saleRows, ...purchaseRows] as Array<{ id: string; created_at: string } & Record<string, unknown>>)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    res.json({ data: rows, type: q.type });
  } catch (err) {
    next(err);
  }
});

transactionsRouter.get('/:id', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const id = req.params.id as string;
    const saleSelect =
      'id, invoice_no, contact_id, date, due_date, status, subtotal, discount_total, taxable_total, tax_total, total, amount_paid, balance, notes, created_at, contacts(id, name, phone, email, gstin)';
    const { data: inv } = await admin
      .from('invoices')
      .select(`${saleSelect}, invoice_items(id, product_id, product(id, name, unit, hsn_code), description, qty, unit, rate, discount_pct, discount_amount, taxable_value, gst_rate, cgst_amount, sgst_amount, igst_amount, tax_amount, line_total, unit_cost)`)
      .eq('id', id)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (inv) {
      const items = (inv.invoice_items ?? [])
        .map((i: Record<string, unknown>) => ({
          id: i.id,
          product_id: i.product_id,
          product_name: (i.product as { name: string } | null)?.name ?? String(i.description ?? '—'),
          unit: i.unit,
          qty: Number(i.qty ?? 0),
          rate: Number(i.rate ?? 0),
          discount_pct: Number(i.discount_pct ?? 0),
          taxable_value: Number(i.taxable_value ?? 0),
          line_total: Number(i.line_total ?? 0),
          unit_cost: Number(i.unit_cost ?? 0),
        }))
        .filter((i: { product_name: string | undefined }) => Boolean(i.product_name));
      res.json({
        type: 'sale',
        id: inv.id,
        invoice_number: inv.invoice_no,
        contact_id: inv.contact_id,
        contact: Array.isArray(inv.contacts) ? inv.contacts[0] ?? null : inv.contacts ?? null,
        date: inv.date,
        due_date: inv.due_date,
        status: inv.status,
        subtotal: Number(inv.subtotal ?? 0),
        discount_total: Number(inv.discount_total ?? 0),
        taxable_total: Number(inv.taxable_total ?? 0),
        tax_total: Number(inv.tax_total ?? 0),
        total: Number(inv.total ?? 0),
        amount_paid: Number(inv.amount_paid ?? 0),
        balance: Number(inv.balance ?? 0),
        notes: inv.notes ?? null,
        items,
      });
    }

    const { data: pur } = await admin
      .from('purchases')
      .select(
        'id, bill_no, contact_id, date, due_date, status, subtotal, freight_inward, discount_total, taxable_total, tax_total, total, amount_paid, balance, notes, created_at, contacts(id, name, phone, email, gstin), purchase_items(id, product_id, product(id, name, unit, hsn_code), description, qty, unit, rate, discount_pct, discount_amount, taxable_value, gst_rate, cgst_amount, sgst_amount, igst_amount, tax_amount, line_total, landed_unit_cost)',
      )
      .eq('id', id)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (pur) {
      const items = (pur.purchase_items ?? [])
        .map((i: Record<string, unknown>) => ({
          id: String(i.id ?? ''),
          product_id: String(i.product_id ?? ''),
          product_name: (i.product as { name: string } | null | undefined)?.name ?? String(i.description ?? '—'),
          unit: String(i.unit ?? ''),
          qty: Number(i.qty ?? 0),
          rate: Number(i.rate ?? 0),
          discount_pct: Number(i.discount_pct ?? 0),
          taxable_value: Number(i.taxable_value ?? 0),
          line_total: Number(i.line_total ?? 0),
          unit_cost: Number(i.landed_unit_cost ?? 0),
        }))
        .filter((i) => i.product_name);
      res.json({
        type: 'purchase',
        id: pur.id,
        invoice_number: pur.bill_no,
        contact_id: pur.contact_id,
        contact: Array.isArray(pur.contacts) ? pur.contacts[0] ?? null : pur.contacts ?? null,
        date: pur.date,
        due_date: pur.due_date,
        status: pur.status,
        transport_cost: Number(pur.freight_inward ?? 0),
        subtotal: Number(pur.subtotal ?? 0),
        discount_total: Number(pur.discount_total ?? 0),
        taxable_total: Number(pur.taxable_total ?? 0),
        tax_total: Number(pur.tax_total ?? 0),
        total: Number(pur.total ?? 0),
        amount_paid: Number(pur.amount_paid ?? 0),
        balance: Number(pur.balance ?? 0),
        notes: pur.notes ?? null,
        items,
      });
    }

    throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
  } catch (err) {
    next(err);
  }
});

transactionsRouter.post('/', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), validateBody(createSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const body = req.body as z.infer<typeof createSchema>;
    const contact = await requireContact(admin, ctx.businessId, body.contact_id, body.type === 'sale' ? 'customer' : 'supplier');
    const products = await getProducts(admin, ctx.businessId, body.items.map((i) => i.product_id));
    const missingProduct = body.items.find((item) => !products.has(item.product_id));
    if (missingProduct) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', 'One of the selected products is no longer available.');
    }

    // Compute each line with the same math as everything else in the product.
    const lines = body.items.map((item) => {
      const product = products.get(item.product_id);
      const computed = computeLine(
        {
          qty: item.qty,
          rate: item.unit_price,
          discountPct: item.discount_pct,
          gstRate: item.gst_rate,
          unitCost: product?.avg_cost ?? 0,
        },
        false,
      );
      return { item, product, computed };
    });

    const subtotal = round2(lines.reduce((a, l) => a + l.computed.gross, 0));
    const discountTotal = round2(lines.reduce((a, l) => a + l.computed.discountAmount, 0));
    const taxableTotal = round2(lines.reduce((a, l) => a + l.computed.taxableValue, 0));
    const cgst = round2(lines.reduce((a, l) => a + l.computed.cgst, 0));
    const sgst = round2(lines.reduce((a, l) => a + l.computed.sgst, 0));
    const igst = round2(lines.reduce((a, l) => a + l.computed.igst, 0));
    const taxTotal = round2(lines.reduce((a, l) => a + l.computed.tax, 0));
    const total = round2(lines.reduce((a, l) => a + l.computed.lineTotal, 0));

    const docNo = await nextDocNo(admin, ctx.businessId, body.type === 'sale' ? 'INV' : 'PUR');
    const today = localISODate();
    const amountPaid = Math.min(round2(body.paid_amount), total);
    const status = statusForTotal(total, amountPaid);

    if (body.type === 'sale') {
      const { data, error } = await admin
        .from('invoices')
        .insert({
          business_id: ctx.businessId,
          invoice_no: docNo,
          contact_id: body.contact_id,
          date: today,
          due_date: body.due_date ?? null,
          status,
          subtotal,
          discount_total: discountTotal,
          taxable_total: taxableTotal,
          cgst_total: cgst,
          sgst_total: sgst,
          igst_total: igst,
          tax_total: taxTotal,
          total,
          amount_paid: amountPaid,
          balance: round2(total - amountPaid),
          notes: body.notes ?? null,
        })
        .select('id, invoice_no')
        .maybeSingle();
      if (error || !data) throw new AppError(500, 'TRANSACTION_CREATE_FAILED', error?.message ?? 'Sale insert failed.');

      await admin.from('invoice_items').insert(
        lines.map(({ item, product, computed }) => ({
          business_id: ctx.businessId,
          invoice_id: data.id,
          product_id: item.product_id,
          description: product?.name ?? '',
          hsn_code: product?.hsn_code ?? null,
          qty: item.qty,
          unit: product?.unit ?? 'pcs',
          rate: item.unit_price,
          discount_pct: item.discount_pct,
          discount_amount: computed.discountAmount,
          taxable_value: computed.taxableValue,
          gst_rate: item.gst_rate,
          cgst_amount: computed.cgst,
          sgst_amount: computed.sgst,
          igst_amount: computed.igst,
          tax_amount: computed.tax,
          line_total: computed.lineTotal,
          unit_cost: round4(computed.cogs / item.qty),
        })),
      );
      // Freight outward on sales = expensed (freight inward is capitalised into
      // landed_unit_cost of purchases).
      if (body.transport_cost > 0) {
        await admin.from('expenses').insert({
          business_id: ctx.businessId,
          category: 'transport',
          vendor: null,
          amount: body.transport_cost,
          expense_date: today,
          notes: `Freight outward: ${docNo}`,
        });
      }
      indexAsync(ctx.businessId, [transactionChunk({ ...data, total, amount_paid: amountPaid, balance: round2(total - amountPaid), status, contacts: [{ name: contact.name }] })]);
      res.status(201).json({ type: 'sale', id: data.id, invoice_number: docNo });
    } else {
      const { data, error } = await admin
        .from('purchases')
        .insert({
          business_id: ctx.businessId,
          contact_id: body.contact_id,
          bill_no: docNo,
          date: today,
          due_date: body.due_date ?? null,
          status,
          freight_inward: body.transport_cost,
          discount_total: discountTotal,
          taxable_total: taxableTotal,
          cgst_total: cgst,
          sgst_total: sgst,
          igst_total: igst,
          tax_total: taxTotal,
          total,
          amount_paid: amountPaid,
          balance: round2(total - amountPaid),
          notes: body.notes ?? null,
        })
        .select('id, bill_no')
        .maybeSingle();
      if (error || !data) throw new AppError(500, 'TRANSACTION_CREATE_FAILED', error?.message ?? 'Purchase insert failed.');

      await admin.from('purchase_items').insert(
        lines.map(({ item, product, computed }) => ({
          business_id: ctx.businessId,
          purchase_id: data.id,
          product_id: item.product_id,
          description: product?.name ?? '',
          hsn_code: product?.hsn_code ?? null,
          qty: item.qty,
          unit: product?.unit ?? 'pcs',
          rate: item.unit_price,
          discount_pct: item.discount_pct,
          discount_amount: computed.discountAmount,
          taxable_value: computed.taxableValue,
          gst_rate: item.gst_rate,
          cgst_amount: computed.cgst,
          sgst_amount: computed.sgst,
          igst_amount: computed.igst,
          tax_amount: computed.tax,
          line_total: computed.lineTotal,
          landed_unit_cost: round4(computed.cogs / item.qty),
        })),
      );
      // Update product stock and average cost on purchase bill save
      for (const line of lines) {
        const productId = line.item.product_id;
        const qtyDelta = line.item.qty;
        if (!productId || qtyDelta <= 0) continue;
        const { data: product, error: prodError } = await admin
          .from('products')
          .select('current_stock, avg_cost')
          .eq('id', productId)
          .maybeSingle();
        if (prodError || !product) continue;
        const newStock = round2(product.current_stock + qtyDelta);
        const cogs = round4(line.computed.cogs / line.item.qty);
        const newAvgCost = round2((product.avg_cost * product.current_stock + cogs * qtyDelta) / newStock);
        await admin
          .from('products')
          .update({ current_stock: newStock, avg_cost: newAvgCost })
          .eq('id', productId);
      }
      indexAsync(ctx.businessId, [transactionChunk({ ...data, total, amount_paid: amountPaid, balance: round2(total - amountPaid), status, contacts: [{ name: contact.name }] })]);
      res.status(201).json({ type: 'purchase', id: data.id, invoice_number: docNo });
    }
  } catch (err) {
    next(err);
  }
});

