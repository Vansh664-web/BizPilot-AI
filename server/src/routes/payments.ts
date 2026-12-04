import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { localISODate } from '../lib/date';
import { fetchAllRows } from '../lib/paginate';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';

const paymentSchema = z
  .object({
    contact_id: z.string().uuid(),
    invoice_id: z.string().uuid().nullable().optional(),
    purchase_id: z.string().uuid().nullable().optional(),
    kind: z.enum(['receipt', 'payment']),
    amount: z.number().gt(0).max(10_000_000),
    mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'card', 'credit']).default('cash'),
    reference: z.string().trim().max(100).optional(),
    paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const paymentsRouter = Router();

interface OpenDocument {
  id: string;
  balance: number | null;
}

/**
 * POST /api/payments — settle a customer receipt or supplier payment.
 * Documents are selected oldest-first (FIFO) and the payment is split across
 * them if it covers more than one bill. Every lookup is business-scoped.
 */
paymentsRouter.post('/', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), validateBody(paymentSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const b = req.body as z.infer<typeof paymentSchema>;

    const { data: contact, error: contactErr } = await admin
      .from('contacts')
      .select('id, type')
      .eq('id', b.contact_id)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (contactErr || !contact) throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found.');

    const expectedKind = contact.type === 'supplier' ? 'payment' : 'receipt';
    if (b.kind !== expectedKind) {
      throw new AppError(422, 'PAYMENT_KIND_MISMATCH', `A ${contact.type} only accepts ${expectedKind}s.`);
    }

    const table = contact.type === 'supplier' ? 'purchases' : 'invoices';
    const explicitId = contact.type === 'supplier' ? b.purchase_id : b.invoice_id;

    let openDocs: OpenDocument[];
    if (explicitId) {
      const { data: doc, error } = await admin
        .from(table)
        .select('id, balance, contact_id')
        .eq('id', explicitId)
        .eq('business_id', ctx.businessId)
        .eq('contact_id', b.contact_id)
        .maybeSingle();
      if (error || !doc) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found for this contact.');
      if (Number(doc.balance ?? 0) <= 0.01) {
        throw new AppError(409, 'DOCUMENT_SETTLED', 'This document already has no pending balance.');
      }
      openDocs = [{ id: doc.id, balance: Number(doc.balance) }];
    } else {
      openDocs = await fetchAllRows<OpenDocument>(
        (from, to) =>
          admin
            .from(table)
            .select('id, balance')
            .eq('business_id', ctx.businessId)
            .eq('contact_id', b.contact_id)
            .gt('balance', 0.01)
            .order('date', { ascending: true })
            .order('id', { ascending: true })
            .range(from, to),
        'PAYMENT_DOCUMENTS_FAILED',
      );
    }
    if (!openDocs.length) throw new AppError(409, 'NO_OPEN_DOCUMENT', 'This contact has no pending balance to settle.');

    const totalOpen = openDocs.reduce((sum, d) => sum + Math.max(Number(d.balance ?? 0), 0), 0);
    let remaining = Math.min(b.amount, totalOpen);
    const allocations: Array<{ id: string; amount: number }> = [];
    for (const doc of openDocs) {
      if (remaining <= 0.01) break;
      const balance = Math.max(Number(doc.balance ?? 0), 0);
      const amount = Math.round(Math.min(remaining, balance) * 100) / 100;
      if (amount <= 0) continue;
      allocations.push({ id: doc.id, amount });
      remaining = Math.round((remaining - amount) * 100) / 100;
    }
    const applied = Math.round(allocations.reduce((sum, a) => sum + a.amount, 0) * 100) / 100;
    if (applied <= 0) throw new AppError(409, 'NO_OPEN_DOCUMENT', 'Nothing left to settle.');

    const paidOn = b.paid_on ?? localISODate();
    for (const allocation of allocations) {
      const { error } = await admin.from('payments').insert({
        business_id: ctx.businessId,
        kind: b.kind,
        contact_id: b.contact_id,
        [contact.type === 'supplier' ? 'purchase_id' : 'invoice_id']: allocation.id,
        amount: allocation.amount,
        mode: b.mode,
        reference: b.reference ?? null,
        paid_on: paidOn,
        notes: b.notes ?? null,
      });
      if (error) throw new AppError(500, 'PAYMENT_FAILED', error.message);
    }

    const { data: firstDoc } = await admin
      .from(table)
      .select('id, status, amount_paid, balance')
      .eq('id', allocations[0].id)
      .eq('business_id', ctx.businessId)
      .maybeSingle();

    res.json({
      applied,
      allocated: allocations.length,
      capped: applied < b.amount - 0.01,
      document: firstDoc ?? null,
    });
  } catch (err) {
    next(err);
  }
});
