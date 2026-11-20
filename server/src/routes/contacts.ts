import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { requireAuth, requireBusiness, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody, validateQuery } from '../middleware/validate';

const contactSchema = z.object({
  type: z.enum(['customer', 'supplier']),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(20).nullable().optional(),
  email: z.string().trim().max(160).nullable().optional(),
  gstin: z.string().trim().max(30).nullable().optional(),
  state: z.string().trim().max(60).nullable().optional(),
  address: z.string().trim().max(200).nullable().optional(),
});

const contactListSchema = z.object({
  type: z.enum(['customer', 'supplier', 'all']).default('all'),
});

export const contactsRouter = Router();

/** List contacts, optionally filtered by type. */
contactsRouter.get('/', requireAuth, requireBusiness, validateQuery(contactListSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const q = res.locals.query as z.infer<typeof contactListSchema>;
    const { data, error } = await admin
      .from('contacts')
      .select('id, type, name, phone, email, gstin, state, billing_address, credit_limit')
      .eq('business_id', ctx.businessId)
      .limit(500)
      .order('name', { ascending: true });
    if (error) throw new AppError(500, 'CONTACTS_LIST_FAILED', error.message);
    const rows = (data ?? []).map((r: any) => ({ ...r, address: r.billing_address ?? null }));
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

/** Quick-add: create a customer or supplier. */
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
