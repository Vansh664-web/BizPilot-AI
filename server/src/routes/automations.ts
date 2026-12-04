import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { env, isGeminiConfigured } from '../env';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { fetchAllRows } from '../lib/paginate';
import { localISODate, addDays } from '../lib/date';
import { round2 } from '../lib/money';
import { requireAuth, requireBusiness, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateQuery } from '../middleware/validate';

export const automationsRouter = Router();

function ai(): GoogleGenAI {
  if (!isGeminiConfigured) throw new AppError(503, 'AI_NOT_CONFIGURED', 'Gemini is not configured on the server.');
  return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
}

async function ask(prompt: string, system: string): Promise<string> {
  const result = await ai().models.generateContent({
    model: env.GEMINI_MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: { systemInstruction: system, temperature: 0.3, maxOutputTokens: 3000 },
  });
  return (result.text ?? '').trim();
}

const clientFilterSchema = z.object({ client: z.string().max(120).optional() }).strict();

/** GET /api/automations/reminders — personalised payment reminder messages. */
automationsRouter.get('/reminders', requireAuth, requireBusiness, validateQuery(clientFilterSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const only = (res.locals.query as z.infer<typeof clientFilterSchema>).client;

    const aging = await fetchAllRows<{ contact_id: string; party_name: string; phone: string | null; outstanding: number; oldest_days: number }>(
      (from, to) => admin.from('v_receivables_aging')
        .select('contact_id, party_name, phone, outstanding, oldest_days')
        .eq('business_id', ctx.businessId)
        .gt('oldest_days', 0)
        .order('outstanding', { ascending: false })
        .range(from, to),
      'AUTOMATION_REMINDERS_FAILED',
    );
    const invoices = await fetchAllRows<{ id: string; invoice_no: string; contact_id: string; balance: number; due_date: string | null }>(
      (from, to) => admin.from('invoices')
        .select('id, invoice_no, contact_id, balance, due_date')
        .eq('business_id', ctx.businessId)
        .gt('balance', 0.01)
        .order('date', { ascending: true })
        .range(from, to),
      'AUTOMATION_INVOICES_FAILED',
    );

    const targets = aging.filter((a) => !only || a.party_name.toLowerCase().includes(only.toLowerCase())).slice(0, 10);
    const reminders = [];
    for (const t of targets) {
      const bills = invoices
        .filter((i) => i.contact_id === t.contact_id)
        .slice(0, 4)
        .map((i) => ({ invoice_no: i.invoice_no, balance: round2(Number(i.balance)), due_date: i.due_date }));
      const total = round2(bills.reduce((a, b) => a + b.balance, 0)) || round2(Number(t.outstanding));
      let message: string;
      try {
        message = await ask(
          `Write a short, polite WhatsApp payment reminder for ${t.party_name}. They have ${bills.length} overdue invoice(s) totalling ₹${total}, ${t.oldest_days} days overdue. Invoice numbers: ${bills.map((b) => `#${b.invoice_no} ₹${b.balance}`).join(', ')}. Include exact amounts, a respectful tone, and a request to confirm payment. Plain text only, under 120 words.`,
          'You write concise, courteous payment reminders for Indian wholesalers. Never invent amounts or invoice numbers. Use Indian rupee formatting (₹1,25,000).',
        );
      } catch {
        message = `Namaste ${t.party_name}, a gentle reminder that invoice(s) ${bills.map((b) => `#${b.invoice_no}`).join(', ')} for ₹${total} are now ${t.oldest_days} days overdue. Kindly arrange payment or let us know when to expect it. Thank you!`;
      }
      reminders.push({
        client: t.party_name,
        phone: t.phone,
        outstanding: total,
        overdueDays: t.oldest_days,
        invoices: bills,
        message,
      });
    }
    res.json({ reminders, generatedAt: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
});

/** GET /api/automations/restock — reorder suggestions + draft PO. */
automationsRouter.get('/restock', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const lowStock = await fetchAllRows<Record<string, unknown>>(
      (from, to) => admin.from('v_low_stock')
        .select('product_id, name, sku, unit, current_stock, min_stock_alert, avg_cost')
        .eq('business_id', ctx.businessId)
        .order('current_stock', { ascending: true })
        .range(from, to),
      'AUTOMATION_RESTOCK_FAILED',
    );
    const since = new Date();
    since.setDate(since.getDate() - 30);
    const movements = await fetchAllRows<{ product_id: string; qty: number }>(
      (from, to) => admin.from('stock_movements')
        .select('product_id, qty')
        .eq('business_id', ctx.businessId)
        .lt('qty', 0)
        .gte('created_at', since.toISOString())
        .range(from, to),
      'AUTOMATION_SALES_VELOCITY_FAILED',
    );
    const velocity = new Map<string, number>();
    for (const m of movements) velocity.set(m.product_id, (velocity.get(m.product_id) ?? 0) + Math.abs(Number(m.qty)));

    const supplier = await admin.from('contacts')
      .select('id, name, phone')
      .eq('business_id', ctx.businessId)
      .eq('type', 'supplier')
      .order('name')
      .limit(1)
      .maybeSingle();

    const items = lowStock.map((p) => {
      const sold = velocity.get(String(p.product_id)) ?? 0;
      const daily = sold / 30;
      const targetDays = 45;
      const reorder = Math.max(Number(p.min_stock_alert ?? 0) * 2, Math.ceil(daily * targetDays - Number(p.current_stock ?? 0)));
      return {
        product: String(p.name),
        sku: String(p.sku ?? ''),
        unit: String(p.unit ?? 'pcs'),
        onHand: Number(p.current_stock ?? 0),
        minAlert: Number(p.min_stock_alert ?? 0),
        unitsSold30d: round2(sold),
        suggestedQty: Math.max(reorder, 1),
        estimatedCost: round2(Math.max(reorder, 1) * Number(p.avg_cost ?? 0)),
      };
    });
    const totalCost = round2(items.reduce((a, i) => a + i.estimatedCost, 0));

    let narrative = '';
    try {
      narrative = await ask(
        `Summarise this restock plan in 3 short bullets for a wholesale business owner. ${items.length} items below reorder level, estimated spend ₹${totalCost}. Top gaps: ${items.slice(0, 4).map((i) => `${i.product} (${i.suggestedQty} ${i.unit})`).join(', ')}. Mention cash-flow impact and prioritise fast movers.`,
        'You are a concise inventory advisor for Indian wholesalers. Use Indian rupee formatting. No invented figures.',
      );
    } catch {
      narrative = `${items.length} items are below reorder level. Prioritise ${items[0]?.product ?? 'fast movers'} and budget approximately ₹${totalCost} for the full replenishment.`;
    }

    res.json({
      items,
      totalCost,
      supplier: supplier.data ?? null,
      draft: {
        title: `Draft Purchase Order — ${localISODate()}`,
        lines: items.map((i) => `${i.product}: ${i.suggestedQty} ${i.unit}`),
        totalCost,
      },
      narrative,
    });
  } catch (err) {
    next(err);
  }
});

// Query window: last 7 days so this is actually a "weekly" digest.
    const today = localISODate();
    const weekAgo = addDays(today, -6); // inclusive backward 7 days

/** GET /api/automations/digest — automated weekly CEO summary. */
automationsRouter.get('/digest', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();

    const invoices = await fetchAllRows<{ net_sales: number; cogs: number; date: string }>(
      (from, to) => admin.from('v_invoice_profit')
        .select('invoice_id, date, net_sales, cogs')
        .eq('business_id', ctx.businessId)
        .not('status', 'in', '(draft,cancelled)')
        .gte('date', weekAgo)
        .lte('date', today)
        .order('invoice_id')
        .range(from, to),
      'AUTOMATION_DIGEST_SALES_FAILED',
    );
    const revenue = round2(invoices.reduce((a, i) => a + Number(i.net_sales ?? 0), 0));
    const cogs = round2(invoices.reduce((a, i) => a + Number(i.cogs ?? 0), 0));
    const expenses = await fetchAllRows<{ category: string; amount: number }>(
      (from, to) => admin.from('expenses').select('category, amount').eq('business_id', ctx.businessId).order('id').range(from, to),
      'AUTOMATION_DIGEST_EXPENSES_FAILED',
    );
    const byCategory = new Map<string, number>();
    for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + Number(e.amount));
    const topExpense = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
    const lowStock = await fetchAllRows<{ name: string }>(
      (from, to) => admin.from('v_low_stock').select('product_id, name').eq('business_id', ctx.businessId).range(from, to),
      'AUTOMATION_DIGEST_STOCK_FAILED',
    );
    const aging = await fetchAllRows<{ party_name: string; outstanding: number; oldest_days: number }>(
      (from, to) => admin.from('v_receivables_aging')
        .select('contact_id, party_name, outstanding, oldest_days')
        .eq('business_id', ctx.businessId).order('outstanding', { ascending: false }).range(from, to),
      'AUTOMATION_DIGEST_AGING_FAILED',
    );
    const best = await fetchAllRows<{ name: string; revenue: number; margin_pct: number }>(
      (from, to) => admin.from('v_product_margins')
        .select('product_id, name, revenue, margin_pct')
        .eq('business_id', ctx.businessId).gt('units_sold', 0).order('revenue', { ascending: false }).range(from, to),
      'AUTOMATION_DIGEST_TOP_SKUS_FAILED',
    );

    const facts = {
      revenue,
      cogs,
      grossProfit: round2(revenue - cogs),
      operatingExpenses: round2([...byCategory.values()].reduce((a, v) => a + v, 0)),
      topExpenseCategory: topExpense?.[0] ?? 'none',
      topExpenseAmount: round2(topExpense?.[1] ?? 0),
      lowStockCount: lowStock.length,
      overdueReceivables: round2(aging.reduce((a, a2) => a + Number(a2.outstanding ?? 0), 0)),
      topSkus: best.slice(0, 3).map((b) => ({ name: b.name, revenue: round2(Number(b.revenue)) })),
      churnRisks: aging.filter((a) => Number(a.oldest_days) > 30).slice(0, 3).map((a) => a.party_name),
    };

    let digest: string;
    try {
      digest = await ask(
        `Write a crisp weekly CEO digest for an Indian wholesale business using ONLY these verified figures (JSON): ${JSON.stringify(facts)}. Cover: net profit position, profit leaks (expense spikes, COGS), top-performing SKUs, overdue collections and client churn risks. End with 2 concrete actions. Use ₹ Indian formatting, Markdown headings and short bullets. Never invent numbers.`,
        'You are a blunt, numbers-first executive advisor. Use only the supplied figures. Cite values exactly.',
      );
    } catch {
      digest = `## Weekly CEO Digest\n- Revenue: ₹${revenue}, Gross profit: ₹${facts.grossProfit}\n- Largest expense: ${facts.topExpenseCategory} at ₹${facts.topExpenseAmount}\n- ${facts.lowStockCount} products need restocking; ₹${facts.overdueReceivables} is overdue.\n- Top SKU: ${facts.topSkus[0]?.name ?? 'n/a'}.`;
    }
    res.json({ digest, facts, generatedAt: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
});
