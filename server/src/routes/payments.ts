import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { requireAuth, requireBusiness, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';

const paymentSchema = z
  .object({
    contact_id: z.string().uuid(),
    invoice_id: z.string().uuid().nullable().optional(),
    purchase_id: z.string().uuid().nullable().optional(),
    kind: z.enum(['receipt', 'payment']),
    amount: z.number().gt(0).max(1_000_000),
    mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'card', 'credit']).default('cash'),
    reference: z.string().trim().max(100).optional(),
    paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const paymentsRouter = Router();

/**
 * POST /api/payments — record a partial/full payment against a pending balance.
 * With no explicit document id, the oldest open document for that contact is
 * settled first (FIFO), which is what a settle-payment UI expects.
 */
paymentsRouter.post('/', requireAuth, requireBusiness, validateBody(paymentSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const b = req.body as z.infer<typeof paymentSchema>;
    const today = b.paid_on ?? new Date().toISOString().slice(0, 10);

    const { data: contact } = await admin
      .from('contacts')
      .select('id, type')
      .eq('id', b.contact_id)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (!contact) throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found.');

    const table = contact.type === 'supplier' ? 'purchases' : 'invoices';
    const docIdField = 'id' as const;
    let targetId = contact.type === 'supplier' ? b.purchase_id : b.invoice_id;

    if (!targetId) {
      const { data: openDocs } = await admin
        .from(table)
        .select(`${docIdField}, balance, amount_paid, total`)
        .eq('business_id', ctx.businessId)
        .eq('contact_id', b.contact_id)
        .gt('balance', 0)
        .order('date', { ascending: true })
        .limit(1);
      const candidate = (openDocs as Array<{ id: string }> | null)?.[0];
      if (!candidate) throw new AppError(409, 'NO_OPEN_DOCUMENT', 'This contact has no pending balance to settle.');
      targetId = candidate.id;
    }

    const { data: doc, error: docErr } = await admin
      .from(table)
      .select('id, total, amount_paid, balance')
      .eq('id', targetId)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (docErr || !doc) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');

    const amount = Math.min(b.amount, Math.max(doc.balance, 0));
    const newBalance = round2(doc.balance - amount);
    const newPaid = round2(doc.amount_paid + amount);
    const status = newBalance <= 0.01 ? 'paid' : newPaid > 0 ? 'partial' : 'sent';

    const { data: updated, error: updErr } = await admin
      .from(table)
      .update({ amount_paid: newPaid, balance: newBalance, status })
      .eq('id', targetId)
      .select('id, status, amount_paid, balance')
      .maybeSingle();
    if (updErr) throw new AppError(500, 'PAYMENT_FAILED', updErr.message);

    await admin.from('payments').insert({
      business_id: ctx.businessId,
      kind: b.kind,
      contact_id: b.contact_id,
      [contact.type === 'supplier' ? 'purchase_id' : 'invoice_id']: targetId,
      amount,
      mode: b.mode,
      reference: b.reference ?? null,
      paid_on: today,
      notes: b.notes ?? null,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
