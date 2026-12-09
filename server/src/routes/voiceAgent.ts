import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenAI, type Content, type FunctionDeclaration, Type } from '@google/genai';
import { env, isGeminiConfigured } from '../env';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { localISODate } from '../lib/date';
import { computeLine, round2, round4 } from '../lib/money';
import { fetchAllRows } from '../lib/paginate';
import { requireAuth, requireBusiness, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';
import { formatContext, retrieve } from '../services/ragService';
import { expenseChunk, indexAsync, productChunk, transactionChunk, clientChunk } from '../services/ragService';

export const voiceAgentRouter = Router();

const VALID_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const voiceCommandSchema = z.object({
  transcript: z.string().trim().max(4000).optional().default(''),
  languageMode: z.enum(['auto', 'hi', 'en']).default('auto'),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(4000),
  })).max(20).default([]),
  audioBase64: z.string().max(15_000_000).optional(),
  mimeType: z.string().max(100).optional(),
  confirmToken: z.string().max(120).optional(),
  rejectToken: z.string().max(120).optional(),
}).strict();

/** Tools that change money, stock or master data. They need explicit approval. */
const MUTATING_TOOLS = new Set(['manage_inventory', 'create_transaction', 'log_expense', 'manage_client_and_reminders']);
const MUTATION_ROLES = new Set(['owner', 'admin', 'accountant']);

type VoiceResponse = {
  spoken_response: string;
  display_markdown: string;
  language: 'hi' | 'en' | 'hinglish';
  executed_actions: Array<{ type: string; label: string; status: 'ok' | 'error' | 'pending_confirmation'; data?: unknown }>;
  ui_commands: Array<{ type: string; payload?: Record<string, unknown> }>;
  transcript?: string;
};

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'navigate_dashboard',
    description: 'Navigate the BizPilot dashboard to a specific page and optionally apply filters/search/date/status.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        route: { type: Type.STRING, description: 'Target route', enum: ['/app/dashboard', '/app/inventory', '/app/clients', '/app/transactions', '/app/expenses', '/app/reports', '/app/automations', '/app/operator'] },
        filters: {
          type: Type.OBJECT,
          description: 'Optional filters to apply',
          properties: {
            search: { type: Type.STRING },
            status: { type: Type.STRING },
            date_range: { type: Type.STRING },
            query: { type: Type.STRING },
          },
        },
      },
      required: ['route'],
    },
  },
  {
    name: 'query_business_data',
    description: 'Query live business SQL data and RAG context for profit, stock, dues, top products, expenses, or historical comparison.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query_type: { type: Type.STRING, enum: ['profit_summary', 'stock_check', 'client_dues', 'top_products', 'expense_breakdown', 'historical_comparison'] },
        entity_name: { type: Type.STRING, description: 'Optional product/client/entity name' },
        date_range: { type: Type.STRING, description: 'Optional date range like this_month, last_month, this_year, today' },
      },
      required: ['query_type'],
    },
  },
  {
    name: 'manage_inventory',
    description: 'Add a product or update stock/prices in inventory.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ['add_product', 'update_stock', 'update_price'] },
        product_name: { type: Type.STRING },
        quantity: { type: Type.NUMBER },
        purchase_price: { type: Type.NUMBER },
        selling_price: { type: Type.NUMBER },
        unit: { type: Type.STRING },
      },
      required: ['action', 'product_name'],
    },
  },
  {
    name: 'create_transaction',
    description: 'Create a sale or purchase transaction, update stock and balances.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: { type: Type.STRING, enum: ['sale', 'purchase'] },
        client_or_supplier_name: { type: Type.STRING },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              product_name: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              unit_price: { type: Type.NUMBER },
            },
            required: ['product_name', 'quantity'],
          },
        },
        transport_cost: { type: Type.NUMBER },
        paid_amount: { type: Type.NUMBER },
      },
      required: ['type', 'client_or_supplier_name', 'items'],
    },
  },
  {
    name: 'log_expense',
    description: 'Record a business expense.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING, enum: ['Transport', 'Rent', 'Electricity', 'Salaries', 'Packaging', 'Other'] },
        amount: { type: Type.NUMBER },
        description: { type: Type.STRING },
      },
      required: ['category', 'amount'],
    },
  },
  {
    name: 'manage_client_and_reminders',
    description: 'Add a client, record a payment, or draft a WhatsApp payment reminder.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ['add_client', 'record_payment', 'draft_reminder'] },
        client_name: { type: Type.STRING },
        phone: { type: Type.STRING },
        amount: { type: Type.NUMBER },
      },
      required: ['action', 'client_name'],
    },
  },
  {
    name: 'trigger_what_if_or_export',
    description: 'Run a what-if simulation, export a report, or toggle theme.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ['simulate_price_change', 'export_report', 'toggle_theme'] },
        details: { type: Type.STRING },
      },
      required: ['action'],
    },
  },
  {
    name: 'get_news',
    description: 'Get live, real-time global or national news headlines from Google News. Use for news, current events, breaking headlines, or topic-specific briefings.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Optional search query or topic, e.g. "Indian economy", "stock market". Leave empty for top headlines.' },
        country: { type: Type.STRING, description: 'Two-letter country code, e.g. IN, US, GB. Defaults to IN.' },
        language: { type: Type.STRING, description: 'Two-letter language code, e.g. en, hi. Defaults to en.' },
        limit: { type: Type.NUMBER, description: 'Maximum headlines to return (1-10). Defaults to 5.' },
      },
      required: [],
    },
  },
];

function getClient() {
  if (!isGeminiConfigured) throw new AppError(503, 'AI_NOT_CONFIGURED', 'Gemini is not configured on the server.');
  return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY! });
}

/** Try the configured model first, then lighter models when it is overloaded. */
async function generateWithFallback(ai: GoogleGenAI, params: Record<string, unknown>): Promise<Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>> {
  const models = [...new Set([env.GEMINI_MODEL, 'gemini-3.1-flash-lite', 'gemini-3.8-flash'])];
  let lastError: unknown;
  for (const model of models) {
    try {
      return await ai.models.generateContent({ ...(params as object), model } as Parameters<GoogleGenAI['models']['generateContent']>[0]);
    } catch (err) {
      lastError = err;
      console.warn('[voice] model unavailable', model, err instanceof Error ? err.message.slice(0, 120) : 'unknown');
    }
  }
  throw lastError;
}

function normalizeName(s: string) {
  return s.trim().toLowerCase();
}

async function findProduct(admin: ReturnType<typeof requireAdminClient>, businessId: string, name: string) {
  const all = await fetchAllRows<Record<string, unknown>>((from, to) =>
    admin.from('products').select('id,name,sku,current_stock,purchase_price,selling_price,avg_cost,unit,hsn_code,gst_rate,min_stock_alert')
      .eq('business_id', businessId).eq('is_active', true).order('name').range(from, to), 'VOICE_PRODUCTS_FAILED');
  const needle = normalizeName(name);
  return all.find((p) => normalizeName(String(p.name)) === needle)
    || all.find((p) => normalizeName(String(p.name)).includes(needle) || needle.includes(normalizeName(String(p.name))))
    || null;
}

async function findContact(admin: ReturnType<typeof requireAdminClient>, businessId: string, name: string, type?: 'customer' | 'supplier') {
  let q = admin.from('contacts').select('id,name,type,phone,whatsapp,email,outstanding_balance,billing_address').eq('business_id', businessId);
  if (type) q = q.eq('type', type);
  const { data } = await q.limit(500);
  const all = (data ?? []) as Array<Record<string, unknown>>;
  const needle = normalizeName(name);
  return all.find((c) => normalizeName(String(c.name)) === needle)
    || all.find((c) => normalizeName(String(c.name)).includes(needle) || needle.includes(normalizeName(String(c.name))))
    || null;
}

function detectLanguage(text: string, preferred: 'auto' | 'hi' | 'en'): 'hi' | 'en' | 'hinglish' {
  if (preferred === 'hi') return 'hi';
  if (preferred === 'en') return 'en';
  const devanagari = (text.match(/[\u0900-\u097F]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (devanagari > 0 && latin > 0) return 'hinglish';
  if (devanagari > latin) return 'hi';
  return 'en';
}

/** Nudge the model to call a tool when the transcript clearly asks for a write. */
function detectMutationTool(text: string): string | null {
  const t = text.toLowerCase();
  if (/payment|paid|receipt|advance/.test(t)) return 'manage_client_and_reminders';
  if (/expense|spent|spend|cost of|freight|transport/.test(t)) return 'log_expense';
  if (/sale|invoice|bill|sold|purchase|buy|order/.test(t)) return 'create_transaction';
  if (/stock|inventory|product|sku|price/.test(t)) return 'manage_inventory';
  return null;
}

/** Human-readable summary of a proposed mutation, shown to the user for approval. */
function describeMutation(name: string, args: Record<string, unknown>): string {
  const inr = (n: unknown) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;
  if (name === 'manage_inventory') {
    const action = String(args.action ?? '');
    if (action === 'add_product') return `Add product "${String(args.product_name ?? '')}" with opening stock ${Number(args.quantity ?? 0)} at ${inr(args.selling_price)}.`;
    if (action === 'update_stock') return `Set stock of "${String(args.product_name ?? '')}" to ${Number(args.quantity ?? 0)} units.`;
    return `Update prices of "${String(args.product_name ?? '')}" to ${inr(args.selling_price)} / ${inr(args.purchase_price)}.`;
  }
  if (name === 'create_transaction') {
    const items = Array.isArray(args.items) ? args.items as Array<Record<string, unknown>> : [];
    return `Create ${String(args.type ?? 'sale')} for "${String(args.client_or_supplier_name ?? '')}" with ${items.length} item(s), payment ${inr(args.paid_amount)}.`;
  }
  if (name === 'log_expense') return `Record ${inr(args.amount)} expense in ${String(args.category ?? 'Other')}${args.description ? ` — ${String(args.description)}` : ''}.`;
  if (name === 'manage_client_and_reminders') {
    const action = String(args.action ?? '');
    if (action === 'add_client') return `Add client "${String(args.client_name ?? '')}".`;
    if (action === 'record_payment') return `Record payment of ${inr(args.amount)} from "${String(args.client_name ?? '')}".`;
    return `Draft a payment reminder for "${String(args.client_name ?? '')}".`;
  }
  return `Execute ${name}.`;
}

/** Every approved voice mutation leaves a tenant-scoped audit record. */
async function writeAudit(
  admin: ReturnType<typeof requireAdminClient>,
  ctx: { businessId: string; userId: string },
  action: string,
  entity: string,
  entityId: string | null,
  meta: Record<string, unknown>,
) {
  await admin.from('audit_log').insert({
    business_id: ctx.businessId,
    user_id: ctx.userId,
    action,
    entity,
    entity_id: entityId,
    meta,
  });
}

async function insertVoiceMessage(
  admin: ReturnType<typeof requireAdminClient>,
  ctx: { businessId: string; userId: string },
  role: 'user' | 'assistant',
  content: string,
) {
  await admin.from('ai_chat_history').insert({
    business_id: ctx.businessId,
    user_id: ctx.userId,
    role,
    content: content.slice(0, 4000),
  });
}

async function buildSnapshot(admin: ReturnType<typeof requireAdminClient>, businessId: string) {
  const today = localISODate();
  const monthStart = today.slice(0, 7) + '-01';
  const [products, expenses, aging, invoices, purchases] = await Promise.all([
    fetchAllRows<Record<string, unknown>>((from, to) => admin.from('products').select('id,name,current_stock,min_stock_alert,purchase_price,selling_price,avg_cost').eq('business_id', businessId).eq('is_active', true).range(from, to), 'V_SNAP_PROD'),
    fetchAllRows<Record<string, unknown>>((from, to) => admin.from('expenses').select('category,amount,expense_date').eq('business_id', businessId).range(from, to), 'V_SNAP_EXP'),
    fetchAllRows<Record<string, unknown>>((from, to) => admin.from('v_receivables_aging').select('party_name,outstanding,days_1_30,days_31_60,days_61_90,days_90_plus').eq('business_id', businessId).range(from, to), 'V_SNAP_AGING').catch(() => [] as Record<string, unknown>[]),
    fetchAllRows<Record<string, unknown>>((from, to) => admin.from('invoices').select('id,date,total,amount_paid,balance,status,taxable_total').eq('business_id', businessId).not('status', 'in', '(draft,cancelled)').range(from, to), 'V_SNAP_INV'),
    fetchAllRows<Record<string, unknown>>((from, to) => admin.from('purchases').select('id,date,total,amount_paid,balance,status,taxable_total').eq('business_id', businessId).not('status', 'in', '(draft,cancelled)').range(from, to), 'V_SNAP_PUR').catch(() => [] as Record<string, unknown>[]),
  ]);
  const monthInvoices = invoices.filter((i) => String(i.date || '').startsWith(monthStart.slice(0, 7)));
  const monthExpenses = expenses.filter((e) => String(e.expense_date || '').startsWith(monthStart.slice(0, 7)));
  const revenue = monthInvoices.reduce((a, i) => a + Number(i.taxable_total ?? i.total ?? 0), 0);
  const expenseTotal = monthExpenses.reduce((a, e) => a + Number(e.amount ?? 0), 0);
  const lowStock = products.filter((p) => Number(p.current_stock ?? 0) <= Number(p.min_stock_alert ?? 0)).slice(0, 10).map((p) => ({ name: p.name, stock: p.current_stock, min: p.min_stock_alert }));
  const dues = aging.slice(0, 10).map((r) => ({ customer: r.party_name, outstanding: Number(r.outstanding ?? 0) }));
  return { today, month: monthStart.slice(0, 7), revenue: round2(revenue), expenses: round2(expenseTotal), netProfitEstimate: round2(revenue - expenseTotal), lowStock, dues, productCount: products.length, invoiceCount: invoices.length, purchaseCount: purchases.length };
}

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: { businessId: string; userId: string; role?: string },
  response: VoiceResponse,
) {
  const admin = requireAdminClient();
  const businessId = ctx.businessId;

  if (name === 'navigate_dashboard') {
    const route = String(args.route || '/app/dashboard');
    const filters = (args.filters as Record<string, unknown>) || {};
    response.ui_commands.push({ type: 'navigate', payload: { route, filters } });
    response.executed_actions.push({ type: 'navigate', label: `Navigated to ${route}`, status: 'ok', data: { route, filters } });
    return { ok: true, route, filters };
  }

  if (name === 'get_news') {
    const { fetchNews } = await import('../services/newsService');
    const result = await fetchNews(args);
    response.executed_actions.push({ type: 'get_news', label: result.query ? `Fetched news: ${result.query}` : 'Fetched latest headlines', status: result.error ? 'error' : 'ok', data: { source: result.source, count: result.headlines.length } });
    return result;
  }

  if (name === 'query_business_data') {
    const queryType = String(args.query_type);
    const entityName = args.entity_name ? String(args.entity_name) : undefined;
    const snapshot = await buildSnapshot(admin, businessId);
    let rag: unknown = [];
    try {
      if (isGeminiConfigured) {
        const q = [queryType, entityName, args.date_range].filter(Boolean).join(' ');
        rag = await retrieve(businessId, q, 5);
      }
    } catch { /* ignore */ }

    if (queryType === 'stock_check') {
      if (entityName) {
        const product = await findProduct(admin, businessId, entityName);
        if (product) return { ok: true, product: { name: product.name, current_stock: product.current_stock, min_stock_alert: product.min_stock_alert, selling_price: product.selling_price, purchase_price: product.purchase_price } };
        return { ok: false, message: `Product not found: ${entityName}`, lowStock: snapshot.lowStock };
      }
      return { ok: true, lowStock: snapshot.lowStock, productCount: snapshot.productCount };
    }
    if (queryType === 'client_dues') {
      if (entityName) {
        const contact = await findContact(admin, businessId, entityName, 'customer');
        if (contact) {
          const { data: bal } = await admin.from('v_party_balances').select('receivable, payable, sales_total, sales_paid').eq('business_id', businessId).eq('contact_id', String(contact.id)).maybeSingle();
          return { ok: true, client: contact.name, receivable: Number(bal?.receivable ?? 0), sales_total: Number(bal?.sales_total ?? 0), sales_paid: Number(bal?.sales_paid ?? 0) };
        }
        return { ok: false, message: `Client not found: ${entityName}`, dues: snapshot.dues };
      }
      return { ok: true, dues: snapshot.dues };
    }
    if (queryType === 'profit_summary' || queryType === 'historical_comparison') {
      return { ok: true, summary: snapshot, rag: Array.isArray(rag) ? rag.slice(0, 3).map((r: any) => ({ label: r.metadata?.name ?? r.entity_type, similarity: r.similarity })) : [] };
    }
    if (queryType === 'top_products') {
      const rows = await fetchAllRows<Record<string, unknown>>((from, to) => admin.from('v_product_margins').select('name,units_sold,revenue,gross_profit,margin_pct').eq('business_id', businessId).order('revenue', { ascending: false }).range(from, to), 'V_TOP_PROD').catch(() => [] as Record<string, unknown>[]);
      return { ok: true, topProducts: rows.slice(0, 10) };
    }
    if (queryType === 'expense_breakdown') {
      const month = snapshot.month;
      const rows = await fetchAllRows<Record<string, unknown>>((from, to) => admin.from('expenses').select('category,amount,expense_date').eq('business_id', businessId).gte('expense_date', `${month}-01`).range(from, to), 'V_EXP_BREAK');
      const byCat: Record<string, number> = {};
      for (const r of rows) byCat[String(r.category)] = round2((byCat[String(r.category)] ?? 0) + Number(r.amount ?? 0));
      return { ok: true, month, breakdown: byCat, total: round2(Object.values(byCat).reduce((a, b) => a + b, 0)) };
    }
    return { ok: true, snapshot };
  }

  if (name === 'manage_inventory') {
    const action = String(args.action);
    const productName = String(args.product_name || '').trim();
    if (!productName) throw new AppError(400, 'MISSING_PRODUCT', 'Product name is required.');
    const existing = await findProduct(admin, businessId, productName);

    if (action === 'add_product') {
      if (existing) {
        response.executed_actions.push({ type: 'manage_inventory', label: `Product already exists: ${existing.name}`, status: 'ok' });
        return { ok: true, message: 'Product already exists', product: existing };
      }
      const insert = {
        business_id: businessId,
        name: productName,
        unit: String(args.unit || 'pcs'),
        purchase_price: Number(args.purchase_price ?? 0),
        selling_price: Number(args.selling_price ?? 0),
        current_stock: Number(args.quantity ?? 0),
        min_stock_alert: 0,
        is_active: true,
      };
      const { data, error } = await admin.from('products').insert(insert).select('id, name, sku, category, unit, purchase_price, selling_price, gst_rate, min_stock_alert, is_active, image_url').maybeSingle();
      if (error || !data) throw new AppError(500, 'PRODUCT_CREATE_FAILED', error?.message ?? 'Could not create product.');
      indexAsync(businessId, [productChunk(data)]);
      response.executed_actions.push({ type: 'manage_inventory', label: `Added product: ${data.name}`, status: 'ok', data: { id: data.id } });
      response.ui_commands.push({ type: 'invalidate', payload: { keys: ['dashboard', 'inventory', 'products'] } });
      return { ok: true, product: data };
    }

    if (!existing) throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product not found: ${productName}`);
    const patch: Record<string, unknown> = {};
    if (action === 'update_stock' && args.quantity !== undefined) patch.current_stock = Number(args.quantity);
    if (action === 'update_price') {
      if (args.selling_price !== undefined) patch.selling_price = Number(args.selling_price);
      if (args.purchase_price !== undefined) patch.purchase_price = Number(args.purchase_price);
    }
    const { data, error } = await admin.from('products').update(patch).eq('id', existing.id).eq('business_id', businessId).select('id, name, sku, category, unit, purchase_price, selling_price, gst_rate, min_stock_alert, is_active, image_url').maybeSingle();
    if (error || !data) throw new AppError(500, 'PRODUCT_UPDATE_FAILED', error?.message ?? 'Could not update product.');
    indexAsync(businessId, [productChunk(data)]);
    response.executed_actions.push({ type: 'manage_inventory', label: `Updated ${data.name}`, status: 'ok', data: { id: data.id } });
    response.ui_commands.push({ type: 'invalidate', payload: { keys: ['dashboard', 'inventory', 'products'] } });
    return { ok: true, product: data };
  }

  if (name === 'create_transaction') {
    const txType = String(args.type) as 'sale' | 'purchase';
    const partyName = String(args.client_or_supplier_name || '').trim();
    const items = Array.isArray(args.items) ? args.items as Array<Record<string, unknown>> : [];
    if (!partyName || items.length === 0) throw new AppError(400, 'INVALID_TRANSACTION', 'Party name and items are required.');
    const contactType = txType === 'sale' ? 'customer' : 'supplier';
    let contact = await findContact(admin, businessId, partyName, contactType);
    if (!contact) {
      const { data: createdContact, error: cErr } = await admin.from('contacts').insert({ business_id: businessId, type: contactType, name: partyName }).select('id,name,type').maybeSingle();
      if (cErr || !createdContact) throw new AppError(500, 'CONTACT_CREATE_FAILED', cErr?.message ?? 'Could not create contact.');
      contact = createdContact as unknown as Record<string, unknown>;
    }
    const resolvedItems: Array<{ product: Record<string, unknown>; qty: number; unitPrice: number }> = [];
    for (const it of items) {
      const p = await findProduct(admin, businessId, String(it.product_name || ''));
      if (!p) throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product not found: ${String(it.product_name)}`);
      const qty = Number(it.quantity ?? 0);
      if (!(qty > 0)) throw new AppError(400, 'INVALID_QTY', `Invalid quantity for ${p.name}`);
      const unitPrice = Number(it.unit_price ?? (txType === 'sale' ? p.selling_price : p.purchase_price) ?? 0);
      resolvedItems.push({ product: p, qty, unitPrice });
    }
    const lines = resolvedItems.map(({ product, qty, unitPrice }) => {
      const computed = computeLine({ qty, rate: unitPrice, discountPct: 0, gstRate: Number(product.gst_rate ?? 0), unitCost: Number(product.avg_cost ?? 0) }, false);
      return { product, qty, unitPrice, computed };
    });
    const subtotal = round2(lines.reduce((a, l) => a + l.computed.gross, 0));
    const discountTotal = round2(lines.reduce((a, l) => a + l.computed.discountAmount, 0));
    const taxableTotal = round2(lines.reduce((a, l) => a + l.computed.taxableValue, 0));
    const cgst = round2(lines.reduce((a, l) => a + l.computed.cgst, 0));
    const sgst = round2(lines.reduce((a, l) => a + l.computed.sgst, 0));
    const igst = round2(lines.reduce((a, l) => a + l.computed.igst, 0));
    const taxTotal = round2(lines.reduce((a, l) => a + l.computed.tax, 0));
    const total = round2(lines.reduce((a, l) => a + l.computed.lineTotal, 0));
    const transportCost = Number(args.transport_cost ?? 0);
    const paidAmount = Math.min(round2(Number(args.paid_amount ?? 0)), total);
    const today = localISODate();
    const docKind = txType === 'sale' ? 'INV' : 'PUR';
    const { data: docNo, error: docErr } = await admin.rpc('fn_next_doc_no', { p_business_id: businessId, p_kind: docKind });
    if (docErr || !docNo) throw new AppError(500, 'DOC_NO_FAILED', docErr?.message ?? 'Could not allocate document number.');
    const status = total > 0 && paidAmount >= total ? 'paid' : paidAmount > 0 ? 'partial' : 'sent';

    if (txType === 'sale') {
      const { data: inv, error: invErr } = await admin.from('invoices').insert({
        business_id: businessId, invoice_no: docNo, contact_id: contact.id, date: today, status,
        subtotal, discount_total: discountTotal, taxable_total: taxableTotal, cgst_total: cgst, sgst_total: sgst, igst_total: igst, tax_total: taxTotal,
        total, amount_paid: paidAmount, balance: round2(total - paidAmount), notes: 'Created via Voice Command',
      }).select('id,invoice_no').maybeSingle();
      if (invErr || !inv) throw new AppError(500, 'SALE_CREATE_FAILED', invErr?.message ?? 'Could not create sale.');
      await admin.from('invoice_items').insert(lines.map(({ product, qty, unitPrice, computed }) => ({
        business_id: businessId, invoice_id: inv.id, product_id: product.id, description: String(product.name), hsn_code: product.hsn_code ?? null, qty, unit: String(product.unit ?? 'pcs'),
        rate: unitPrice, discount_pct: 0, discount_amount: computed.discountAmount, taxable_value: computed.taxableValue, gst_rate: Number(product.gst_rate ?? 0),
        cgst_amount: computed.cgst, sgst_amount: computed.sgst, igst_amount: computed.igst, tax_amount: computed.tax, line_total: computed.lineTotal, unit_cost: round4(computed.cogs / qty),
      })));
      if (transportCost > 0) {
        await admin.from('expenses').insert({ business_id: businessId, category: 'transport', amount: transportCost, expense_date: today, notes: `Freight outward: ${docNo}`, payment_mode: 'cash' });
      }
      indexAsync(businessId, [transactionChunk({ ...inv, total, amount_paid: paidAmount, balance: round2(total - paidAmount), status, contacts: [{ name: String(contact.name) }] })]);
      response.executed_actions.push({ type: 'create_transaction', label: `Created sale ${docNo} for ₹${total}`, status: 'ok', data: { id: inv.id, type: 'sale' } });
      response.ui_commands.push({ type: 'invalidate', payload: { keys: ['dashboard', 'transactions', 'inventory', 'clients'] } });
      return { ok: true, type: 'sale', id: inv.id, invoice_number: docNo, total, amount_paid: paidAmount, balance: round2(total - paidAmount) };
    } else {
      const { data: pur, error: purErr } = await admin.from('purchases').insert({
        business_id: businessId, bill_no: docNo, contact_id: contact.id, date: today, status, freight_inward: transportCost,
        subtotal, discount_total: discountTotal, taxable_total: taxableTotal, cgst_total: cgst, sgst_total: sgst, igst_total: igst, tax_total: taxTotal,
        total, amount_paid: paidAmount, balance: round2(total - paidAmount), notes: 'Created via Voice Command',
      }).select('id,bill_no').maybeSingle();
      if (purErr || !pur) throw new AppError(500, 'PURCHASE_CREATE_FAILED', purErr?.message ?? 'Could not create purchase.');
      await admin.from('purchase_items').insert(lines.map(({ product, qty, unitPrice, computed }) => ({
        business_id: businessId, purchase_id: pur.id, product_id: product.id, description: String(product.name), hsn_code: product.hsn_code ?? null, qty, unit: String(product.unit ?? 'pcs'),
        rate: unitPrice, discount_pct: 0, discount_amount: computed.discountAmount, taxable_value: computed.taxableValue, gst_rate: Number(product.gst_rate ?? 0),
        cgst_amount: computed.cgst, sgst_amount: computed.sgst, igst_amount: computed.igst, tax_amount: computed.tax, line_total: computed.lineTotal, landed_unit_cost: round4(computed.cogs / qty),
      })));
      indexAsync(businessId, [transactionChunk({ ...pur, total, amount_paid: paidAmount, balance: round2(total - paidAmount), status, contacts: [{ name: String(contact.name) }] })]);
      response.executed_actions.push({ type: 'create_transaction', label: `Created purchase ${docNo} for ₹${total}`, status: 'ok', data: { id: pur.id, type: 'purchase' } });
      response.ui_commands.push({ type: 'invalidate', payload: { keys: ['dashboard', 'transactions', 'inventory', 'clients'] } });
      return { ok: true, type: 'purchase', id: pur.id, invoice_number: docNo, total, amount_paid: paidAmount, balance: round2(total - paidAmount) };
    }
  }

  if (name === 'log_expense') {
    const categoryMap: Record<string, string> = { Transport: 'transport', Rent: 'rent', Electricity: 'electricity', Salaries: 'salary', Packaging: 'packaging', Other: 'other' };
    const category = categoryMap[String(args.category)] || 'other';
    const amount = Number(args.amount);
    if (!(amount > 0)) throw new AppError(400, 'INVALID_AMOUNT', 'Expense amount must be greater than 0.');
    const description = String(args.description || '').trim() || null;
    const { data, error } = await admin.from('expenses').insert({
      business_id: businessId, category, amount, expense_date: localISODate(), payment_mode: 'cash', notes: description, vendor: null,
    }).select('id,category,amount,expense_date,notes').maybeSingle();
    if (error || !data) throw new AppError(500, 'EXPENSE_CREATE_FAILED', error?.message ?? 'Could not log expense.');
    indexAsync(businessId, [expenseChunk(data)]);
    response.executed_actions.push({ type: 'log_expense', label: `Logged expense ₹${amount} (${String(args.category)})`, status: 'ok', data: { id: data.id } });
    response.ui_commands.push({ type: 'invalidate', payload: { keys: ['dashboard', 'expenses'] } });
    return { ok: true, expense: data };
  }

  if (name === 'manage_client_and_reminders') {
    const action = String(args.action);
    const clientName = String(args.client_name || '').trim();
    if (!clientName) throw new AppError(400, 'MISSING_CLIENT', 'Client name is required.');
    if (action === 'add_client') {
      const existing = await findContact(admin, businessId, clientName);
      if (existing) {
        response.executed_actions.push({ type: 'manage_client', label: `Client already exists: ${existing.name}`, status: 'ok' });
        return { ok: true, client: existing, message: 'Client already exists' };
      }
      const { data, error } = await admin.from('contacts').insert({
        business_id: businessId, type: 'customer', name: clientName, phone: args.phone ? String(args.phone) : null, whatsapp: args.phone ? String(args.phone) : null,
      }).select('id,name,phone,whatsapp,type').maybeSingle();
      if (error || !data) throw new AppError(500, 'CLIENT_CREATE_FAILED', error?.message ?? 'Could not add client.');
      indexAsync(businessId, [clientChunk(data)]);
      response.executed_actions.push({ type: 'manage_client', label: `Added client ${data.name}`, status: 'ok', data: { id: data.id } });
      response.ui_commands.push({ type: 'invalidate', payload: { keys: ['clients', 'dashboard'] } });
      return { ok: true, client: data };
    }
    const client = await findContact(admin, businessId, clientName, 'customer');
    if (!client) throw new AppError(404, 'CLIENT_NOT_FOUND', `Client not found: ${clientName}`);
    if (action === 'record_payment') {
      const amount = Number(args.amount ?? 0);
      if (!(amount > 0)) throw new AppError(400, 'INVALID_AMOUNT', 'Payment amount must be greater than 0.');
      const { data: payment, error } = await admin.from('payments').insert({
        business_id: businessId, kind: 'receipt', contact_id: client.id, amount, mode: 'cash', paid_on: localISODate(), notes: 'Recorded via Voice Command',
      }).select('id,amount,paid_on,mode').maybeSingle();
      if (error || !payment) throw new AppError(500, 'PAYMENT_FAILED', error?.message ?? 'Could not record payment.');
      response.executed_actions.push({ type: 'record_payment', label: `Recorded payment ₹${amount} from ${client.name}`, status: 'ok', data: { id: payment.id } });
      response.ui_commands.push({ type: 'invalidate', payload: { keys: ['clients', 'dashboard', 'transactions'] } });
      return { ok: true, payment, client: { id: client.id, name: client.name } };
    }
    if (action === 'draft_reminder') {
      const amount = Number(args.amount ?? 0);
      const { data: bal } = await admin.from('v_party_balances').select('receivable,sales_total,sales_paid').eq('business_id', businessId).eq('contact_id', String(client.id)).maybeSingle();
      const due = amount > 0 ? amount : Number(bal?.receivable ?? 0);
      const msgHi = `Namaste ${client.name} ji, aapka ₹${due.toLocaleString('en-IN')} ka payment pending hai. Kripya jaldi se payment kar dein. Dhanyavaad. - BizPilot`;
      const msgEn = `Hello ${client.name}, your pending payment of ₹${due.toLocaleString('en-IN')} is due. Please make the payment at your earliest convenience. Thank you. - BizPilot`;
      response.ui_commands.push({ type: 'draft_reminder', payload: { clientId: client.id, clientName: client.name, phone: client.phone || client.whatsapp, amount: due, messageHi: msgHi, messageEn: msgEn } });
      response.executed_actions.push({ type: 'draft_reminder', label: `Drafted reminder for ${client.name}`, status: 'ok' });
      return { ok: true, client: { id: client.id, name: client.name, phone: client.phone }, due, messageHi: msgHi, messageEn: msgEn };
    }
  }

  if (name === 'trigger_what_if_or_export') {
    const action = String(args.action);
    if (action === 'toggle_theme') {
      response.ui_commands.push({ type: 'toggle_theme' });
      response.executed_actions.push({ type: 'toggle_theme', label: 'Toggled theme', status: 'ok' });
      return { ok: true };
    }
    if (action === 'export_report') {
      response.ui_commands.push({ type: 'export_report', payload: { details: String(args.details || 'dashboard') } });
      response.executed_actions.push({ type: 'export_report', label: 'Export report requested', status: 'ok' });
      return { ok: true };
    }
    if (action === 'simulate_price_change') {
      response.ui_commands.push({ type: 'simulate', payload: { details: String(args.details || '') } });
      response.executed_actions.push({ type: 'simulate', label: 'Opened simulation', status: 'ok' });
      return { ok: true, details: String(args.details || '') };
    }
  }

  return { ok: false, message: `Unknown tool: ${name}` };
}

function buildSystemPrompt(languageMode: 'auto' | 'hi' | 'en') {
  return `You are BizPilot Live Voice Command Center, a real-time 2-way bilingual (Hindi + English / Hinglish) AI agent for an Indian business owner.
You can control the BizPilot dashboard, query live business data, and execute business operations using the provided tools. You can also answer general real-world knowledge questions helpfully.

Rules:
- For business data/actions, use ONLY tool results and provided context. Never invent business numbers, clients, products, or invoices.
- For general knowledge questions (not requiring business data), answer clearly and accurately.
- Reply in natural conversational language. Default to Hinglish unless language mode forces Hindi or English. Match the user's language.
- Keep spoken_response short and natural for TTS (1-4 sentences). It should sound like a helpful assistant.
- display_markdown should be clear and useful (tables/bullets/numbers) for the dashboard UI.
- For read queries and navigation, execute immediately.
- For financial mutations (creating sale/purchase, recording payment, logging expense, inventory writes) you MUST call the matching tool with the exact details. NEVER merely describe what you would do and never ask the user yourself. The system will ask for approval and execute ONLY after the user approves. Never claim completion before an executed-action result confirms it.
- If a required entity is missing, ask a concise follow-up question.
- When you draft a reminder, include the draft in display_markdown.
- Output the FINAL answer as strict JSON with keys: spoken_response (string), display_markdown (string), language ("hi"|"en"|"hinglish"), requires_confirmation (boolean optional).
- Do not wrap JSON in markdown fences.
Language mode: ${languageMode}.`;
}

async function transcribeAudio(audioBase64: string, mimeType: string | undefined) {
  const ai = getClient();
  const result = await generateWithFallback(ai, {
    contents: [{ role: 'user', parts: [
      { inlineData: { data: audioBase64, mimeType: mimeType || 'audio/webm' } },
      { text: 'Transcribe this audio exactly. Return only the transcript text. It may be Hindi, English, or Hinglish.' },
    ] }],
  });
  return (result.text || '').trim();
}

voiceAgentRouter.post('/voice-command', requireAuth, requireBusiness, validateBody(voiceCommandSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const body = req.body as z.infer<typeof voiceCommandSchema>;
    const admin = requireAdminClient();

    // ---- Approval / rejection of a previously proposed mutation -------------
    // Use a single conditional UPDATE so that concurrent approvals of the same
    // token cannot both succeed — the UPDATE only succeeds if status is still 'pending'.
    const decisionToken = body.confirmToken || body.rejectToken;
    if (decisionToken) {
      const { data: pending, error: pendingError } = await admin
        .from('voice_pending_actions')
        .select('*')
        .eq('token', decisionToken)
        .eq('business_id', ctx.businessId)
        .eq('user_id', ctx.userId)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();
      if (pendingError || !pending) {
        throw new AppError(410, 'CONFIRMATION_EXPIRED', 'This approval has expired. Please repeat the command.');
      }
      if (body.rejectToken) {
        await admin.from('voice_pending_actions').update({ status: 'rejected' }).eq('id', pending.id);
        const cancelled: VoiceResponse = {
          spoken_response: 'Okay, I have cancelled that action.',
          display_markdown: 'Action cancelled. Nothing was changed.',
          language: 'en',
          executed_actions: [{ type: String(pending.tool_name), label: 'Cancelled by user', status: 'error' }],
          ui_commands: [],
        };
        await writeAudit(admin, ctx, 'voice_action_rejected', String(pending.tool_name), String(pending.id), { token: decisionToken });
        await insertVoiceMessage(admin, ctx, 'assistant', cancelled.spoken_response);
        res.json(cancelled);
        return;
      }

      if (!MUTATION_ROLES.has(ctx.role)) {
        throw new AppError(403, 'INSUFFICIENT_ROLE', 'Your role does not allow this action. Ask an owner or admin.');
      }
      // Atomic: only succeed if status is still pending; returns 0 rows if another
      // request already approved/rejected it in the meantime.
      const { error: updateError, data: updated } = await admin
        .from('voice_pending_actions')
        .update({ status: 'approved' })
        .eq('id', pending.id)
        .eq('status', 'pending')
        .select();
      if (updateError) throw new AppError(500, 'VOICE_APPROVE_FAILED', updateError.message);
      if (!updated || updated.length === 0) {
        throw new AppError(409, 'CONFIRMATION_EXPIRED', 'This approval has already been handled. Please repeat the command.');
      }

      const approved: VoiceResponse = {
        spoken_response: '',
        display_markdown: '',
        language: 'en',
        executed_actions: [],
        ui_commands: [],
        transcript: String(pending.transcript || ''),
      };
      let entityId: string | null = null;
      try {
        const out = await executeTool(
          String(pending.tool_name),
          (pending.tool_args || {}) as Record<string, unknown>,
          { businessId: ctx.businessId, userId: ctx.userId, role: ctx.role },
          approved,
        );
        entityId = (out as { id?: string; invoice_number?: string } | null)?.id ?? null;
        approved.spoken_response = `Done. ${String(pending.summary)}`;
        approved.display_markdown = `✅ **Approved and executed**\n\n${String(pending.summary)}`;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Tool failed';
        approved.executed_actions.push({ type: String(pending.tool_name), label: `Failed: ${message}`, status: 'error' });
        approved.spoken_response = `Could not complete that action: ${message}`;
        approved.display_markdown = `❌ ${message}`;
      }
      await writeAudit(admin, ctx, 'voice_action_approved', String(pending.tool_name), entityId ?? String(pending.id), {
        token: decisionToken,
        args: pending.tool_args,
        summary: pending.summary,
      });
      await insertVoiceMessage(admin, ctx, 'assistant', approved.spoken_response);
      res.json(approved);
      return;
    }

    let transcript = (body.transcript || '').trim();
    if (!transcript && body.audioBase64) {
      transcript = await transcribeAudio(body.audioBase64, body.mimeType);
    }
    if (!transcript) throw new AppError(400, 'EMPTY_TRANSCRIPT', 'Please say or type a command.');
    await insertVoiceMessage(admin, ctx, 'user', transcript);

    const response: VoiceResponse = {
      spoken_response: '',
      display_markdown: '',
      language: detectLanguage(transcript, body.languageMode),
      executed_actions: [],
      ui_commands: [],
      transcript,
    };

    const ai = getClient();
    const history: Content[] = [];
    for (const h of body.history.slice(-10)) {
      history.push({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.content }] });
    }
    history.push({ role: 'user', parts: [{ text: transcript }] });

    const tools = [{ functionDeclarations: TOOL_DECLARATIONS }];
    let contents: Content[] = history;
    let finalText = '';

    for (let step = 0; step < 8; step++) {
      const result = await generateWithFallback(ai, {
        contents,
        config: {
          systemInstruction: buildSystemPrompt(body.languageMode),
          tools,
          temperature: 0.4,
          ...(step === 0 && detectMutationTool(transcript)
            ? { toolConfig: { functionCallingConfig: { mode: 'ANY', allowedFunctionNames: [detectMutationTool(transcript) as string] } } }
            : {}),
        },
      });

      const calls = result.functionCalls || [];
      if (calls.length > 0) {
        const modelParts: any[] = [];
        const signatures = new Map<string, string>();
        for (const part of result.candidates?.[0]?.content?.parts || []) {
          const p = part as { functionCall?: { id?: string; name?: string }; thoughtSignature?: string };
          if (p.functionCall && p.thoughtSignature) {
            signatures.set(String(p.functionCall.id ?? p.functionCall.name), p.thoughtSignature);
          }
        }
        for (const c of calls) {
          const signature = signatures.get(String((c as { id?: string }).id ?? c.name));
          modelParts.push({
            functionCall: { name: c.name, args: c.args || {} },
            ...(signature ? { thoughtSignature: signature } : {}),
          });
        }
        contents = [...contents, { role: 'model', parts: modelParts }];

        const responseParts: any[] = [];
        for (const call of calls) {
          const name = String(call.name);
          const args = (call.args || {}) as Record<string, unknown>;
          const summary = describeMutation(name, args);
          try {
            if (MUTATING_TOOLS.has(name)) {
              if (!MUTATION_ROLES.has(ctx.role)) {
                const message = 'Your role does not allow financial or inventory changes. Ask an owner or admin.';
                response.executed_actions.push({ type: name, label: message, status: 'error' });
                responseParts.push({ functionResponse: { name: call.name, response: { error: message } } });
                continue;
              }
              const token = randomUUID();
              await admin.from('voice_pending_actions').insert({
                business_id: ctx.businessId,
                user_id: ctx.userId,
                token,
                tool_name: name,
                tool_args: args,
                summary,
                transcript,
              });
              response.executed_actions.push({ type: name, label: `Pending approval: ${summary}`, status: 'pending_confirmation', data: { token } });
              response.ui_commands.push({ type: 'confirmation_required', payload: { token, message: summary } });
              responseParts.push({
                functionResponse: {
                  name: call.name,
                  response: { pending_confirmation: true, token, message: 'Not executed yet. The user must approve before this action runs. Tell them what you propose and do not claim it was done.' },
                },
              });
              continue;
            }
            const out = await executeTool(name, args, { businessId: ctx.businessId, userId: ctx.userId, role: ctx.role }, response);
            responseParts.push({ functionResponse: { name: call.name, response: { result: out } } });
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Tool failed';
            response.executed_actions.push({ type: String(call.name), label: `Failed: ${message}`, status: 'error' });
            responseParts.push({ functionResponse: { name: call.name, response: { error: message } } });
          }
        }
        contents = [...contents, { role: 'user', parts: responseParts }];
        continue;
      }

      finalText = (result.text || '').trim();
      break;
    }

    let parsed: any = null;
    if (finalText) {
      try {
        parsed = JSON.parse(finalText);
      } catch {
        const m = finalText.match(/\{[\s\S]*\}/);
        if (m) { try { parsed = JSON.parse(m[0]); } catch { /* ignore */ } }
      }
    }

    if (parsed && typeof parsed === 'object') {
      response.spoken_response = String(parsed.spoken_response || parsed.spokenResponse || '').trim();
      response.display_markdown = String(parsed.display_markdown || parsed.displayMarkdown || '').trim();
      const lang = String(parsed.language || response.language);
      if (lang === 'hi' || lang === 'en' || lang === 'hinglish') response.language = lang;
      if (parsed.requires_confirmation && !response.ui_commands.some((c) => c.type === 'confirmation_required')) {
        response.ui_commands.push({ type: 'confirmation_required', payload: { message: response.spoken_response } });
      }
    } else if (finalText) {
      // Some models reply with prose instead of the requested JSON. Keep the
      // answer instead of replacing it with a generic apology.
      response.display_markdown = finalText;
      response.spoken_response = finalText
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[#*_`>|]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 400);
    }

    if (!response.spoken_response && response.display_markdown) {
      response.spoken_response = response.display_markdown.replace(/\s+/g, ' ').trim().slice(0, 400);
    }
    if (!response.spoken_response) {
      const done = response.executed_actions.filter((action) => action.status === 'ok');
      const waiting = response.executed_actions.filter((action) => action.status === 'pending_confirmation');
      if (done.length > 0) {
        response.spoken_response = `Done: ${done.map((action) => action.label).join(', ')}`;
        response.display_markdown = done.map((action) => `✅ ${action.label}`).join('\n');
      } else if (waiting.length > 0) {
        response.spoken_response = 'I have prepared the action. Please approve it to save the change.';
        response.display_markdown = waiting.map((action) => `⏳ ${action.label}`).join('\n');
      } else {
        response.spoken_response = response.language === 'hi'
          ? 'Maaf kijiye, main abhi command process nahi kar paya. Kripya dobara boliye.'
          : 'Sorry, I could not process that command. Please try again.';
      }
    }
    if (!response.display_markdown) response.display_markdown = response.spoken_response;
    await insertVoiceMessage(admin, ctx, 'assistant', response.spoken_response);

    res.json(response);
  } catch (err) {
    next(err);
  }
});
