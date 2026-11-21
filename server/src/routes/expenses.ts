import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { localISODate } from '../lib/date';
import { fetchAllRows } from '../lib/paginate';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';
import { expenseChunk, indexAsync } from '../services/ragService';

const expenseCreateSchema = z.object({
  category: z.enum(['transport', 'freight', 'electricity', 'salary', 'rent', 'packaging', 'utilities', 'misc', 'maintenance', 'marketing', 'raw_material', 'other']),
  amount: z.number().gt(0).max(10_000_000),
  vendor: z.string().trim().max(160).nullable().optional(),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(localISODate),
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
    indexAsync(ctx.businessId, [expenseChunk(data)]);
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
    const data = await fetchAllRows<Record<string, unknown>>(
      (from, to) =>
        admin
          .from('expenses')
          .select('id, category, amount, vendor, expense_date, payment_mode, notes, created_at')
          .eq('business_id', ctx.businessId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to),
      'EXPENSES_LIST_FAILED',
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/finance — P&L for the whole business:
 * Gross Sales → COGS → Gross Profit → Operating Expenses → Net Profit.
 *
 * Sales and COGS come from v_invoice_profit so draft/cancelled invoices can
 * never inflate profit. Raw material purchases are inventory, not an expense,
 * so that category is excluded from operating costs (COGS captures it at sale).
 */
expensesRouter.get('/finance', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();

    const invoices = await fetchAllRows<{ net_sales: number; cogs: number }>(
      (from, to) =>
        admin
          .from('v_invoice_profit')
          .select('invoice_id, net_sales, cogs')
          .eq('business_id', ctx.businessId)
          .not('status', 'in', '(draft,cancelled)')
          .order('invoice_id', { ascending: true })
          .range(from, to),
      'FINANCE_SALES_FAILED',
    );
    const sales = invoices.reduce((a, r) => a + Number(r.net_sales ?? 0), 0);
    const cogs = invoices.reduce((a, r) => a + Number(r.cogs ?? 0), 0);

    const expenses = await fetchAllRows<{ category: string; amount: number }>(
      (from, to) =>
        admin
          .from('expenses')
          .select('category, amount')
          .eq('business_id', ctx.businessId)
          .neq('category', 'raw_material')
          .order('id', { ascending: true })
          .range(from, to),
      'FINANCE_EXPENSES_FAILED',
    );
    const operating = expenses.reduce((a, r) => a + Number(r.amount ?? 0), 0);

    const purchases = await fetchAllRows<{ freight_inward: number }>(
      (from, to) =>
        admin
          .from('purchases')
          .select('freight_inward')
          .eq('business_id', ctx.businessId)
          .not('status', 'in', '(draft,cancelled)')
          .order('id', { ascending: true })
          .range(from, to),
      'FINANCE_FREIGHT_FAILED',
    );
    const freightIn = purchases.reduce((a, r) => a + Number(r.freight_inward ?? 0), 0);

    const r2 = (v: number) => Math.round(v * 100) / 100;
    const netSales = r2(sales);
    const cogsRounded = r2(cogs);
    const grossProfit = r2(netSales - cogsRounded);
    const operatingExpenses = r2(operating);
    const netProfit = r2(grossProfit - operatingExpenses);

    res.json({
      grossSales: netSales,
      cogs: cogsRounded,
      grossProfit,
      operatingExpenses,
      freightIn: r2(freightIn),
      netProfit,
      marginPct: netSales > 0 ? r2((netProfit / netSales) * 100) : 0,
    });
  } catch (err) {
    next(err);
  }
});
