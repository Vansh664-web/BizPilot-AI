import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';

const expenseCreateSchema = z.object({
  category: z.enum(['transport', 'freight', 'electricity', 'salary', 'rent', 'packaging', 'utilities', 'misc', 'maintenance', 'marketing', 'raw_material', 'other']),
  amount: z.number().gt(0).max(1_000_000),
  vendor: z.string().trim().max(160).nullable().optional(),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(() => new Date().toISOString().slice(0, 10)),
  description: z.string().trim().max(500).nullable().optional(),
  payment_mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'card', 'credit']).default('cash'),
});

export const expensesRouter = Router();

/** POST /api/expenses — log one expense. */
expensesRouter.post('/', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), validateBody(expenseCreateSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const { data, error } = await admin
      .from('expenses')
      .insert({
        business_id: ctx.businessId,
        category: req.body.category,
        amount: req.body.amount,
        vendor: req.body.vendor ?? null,
        expense_date: req.body.expense_date,
        payment_mode: req.body.payment_mode,
        notes: req.body.description ?? null,
      })
      .select('id, category, amount, vendor, expense_date, payment_mode, created_at')
      .maybeSingle();
    if (error || !data) throw new AppError(500, 'EXPENSE_CREATE_FAILED', error?.message ?? 'Could not save expense.');
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
});

/** GET /api/expenses — list expenses, newest first. */
expensesRouter.get('/', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const { data, error } = await admin
      .from('expenses')
      .select('id, category, amount, vendor, expense_date, payment_mode, notes, created_at')
      .eq('business_id', ctx.businessId)
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) throw new AppError(500, 'EXPENSES_LIST_FAILED', error.message);
    res.json({ data: data ?? [] });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/finance — P&L summary for the business:
 * Gross Sales → COGS → Gross Profit → Operating Expenses → Net Profit.
 */
expensesRouter.get('/finance', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();

    // Sales: exclude draft/cancelled documents.
    const { data: inv } = await admin
      .from('invoices')
      .select('subtotal, amount_paid, status')
      .eq('business_id', ctx.businessId)
      .not('status', 'in', '(draft,cancelled)');
    const sales = (inv ?? []).reduce((a, r) => a + Number(r.subtotal ?? 0), 0);

    // COGS from invoice line items (moving-average snapshot at sale time).
    const { data: invItems } = await admin
      .from('invoice_items')
      .select('qty, unit_cost')
      .eq('business_id', ctx.businessId);
    const cogs = (invItems ?? []).reduce((a, r) => a + Number(r.qty ?? 0) * Number(r.unit_cost ?? 0), 0);

    // Operating expenses: everything except raw-material cost (COGS already counts
    // raw material that left the business via sales; purchases raise stock).
    const { data: exp } = await admin
      .from('expenses')
      .select('category, amount')
      .eq('business_id', ctx.businessId)
      .neq('category', 'raw_material');
    const operating = (exp ?? []).reduce((a, r) => a + Number(r.amount ?? 0), 0);

    // Purchase-side freight (freight inward is part of purchase costs, kept separate here).
    const { data: pur } = await admin
      .from('purchases')
      .select('freight_inward')
      .eq('business_id', ctx.businessId);
    const freightIn = (pur ?? []).reduce((a, r) => a + Number(r.freight_inward ?? 0), 0);

    const grossProfit = Math.round(sales - cogs);
    const netProfit = Math.round(grossProfit - operating);

    res.json({
      grossSales: sales,
      cogs: cogs,
      grossProfit,
      operatingExpenses: operating,
      freightIn,
      netProfit,
      marginPct: sales > 0 ? Math.round((netProfit / sales) * 1000) / 10 : 0,
    });
  } catch (err) {
    next(err);
  }
});
