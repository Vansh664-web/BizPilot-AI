import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { requireAuth, requireBusiness, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody, validateQuery } from '../middleware/validate';
import { fetchAllRows } from '../lib/paginate';

const contactSchema = z.object({
  type: z.enum(['customer', 'supplier']),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(20).nullable().optional(),
  email: z.string().trim().email().max(160).nullable().optional(),
  gstin: z.string().trim().max(30).nullable().optional(),
  state: z.string().trim().max(60).nullable().optional(),
  address: z.string().trim().max(200).nullable().optional(),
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
}

/** List contacts, optionally filtered by type, with business-scoped balances. */
contactsRouter.get('/', requireAuth, requireBusiness, validateQuery(contactListSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const q = res.locals.query as z.infer<typeof contactListSchema>;

    let query = admin
      .from('contacts')
      .select('id, type, name, phone, email, gstin, state, billing_address, credit_limit')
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
          .select('contact_id, receivable, payable, sales_total, sales_paid, purchase_total, purchase_paid, oldest_receivable_days, oldest_payable_days')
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
      };
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

/** Quick-add: create a customer or supplier inside this business only. */
contactsRouter.post('/', requireAuth, requireBusiness, validateBody(contactSchema), async (req, res, next) => {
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
        email: body.email || null,
        gstin: body.gstin || null,
        state: body.state || null,
        billing_address: body.address || null,
      })
      .select('id, type, name, phone, email, gstin, state')
      .maybeSingle();
    if (error || !data) throw new AppError(500, 'CONTACT_CREATE_FAILED', error?.message ?? 'Could not create contact.');
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
});
