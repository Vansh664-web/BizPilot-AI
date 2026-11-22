import { GoogleGenAI } from '@google/genai';
import { env, isGeminiConfigured } from '../env';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { fetchAllRows } from '../lib/paginate';

const EMBEDDING_MODEL = 'gemini-embedding-001';
const EMBEDDING_DIMENSIONS = 768;

export interface EmbeddingChunk {
  entity_type: 'product' | 'client' | 'transaction' | 'expense' | 'document';
  entity_id: string;
  content: string;
  metadata: Record<string, unknown>;
}

export interface RetrievedChunk {
  entity_type: string;
  entity_id: string;
  content: string;
  metadata: Record<string, unknown>;
  similarity: number;
}

let genAI: GoogleGenAI | null = null;
function client(): GoogleGenAI {
  if (!isGeminiConfigured) throw new Error('GEMINI_API_KEY is not configured');
  if (!genAI) genAI = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return genAI;
}

/** Embed a single piece of text with Gemini's 768-dimension embedding model. */
export async function embedText(text: string): Promise<number[]> {
  const result = await client().models.embedContent({
    model: EMBEDDING_MODEL,
    contents: text.slice(0, 8000),
    config: { outputDimensionality: EMBEDDING_DIMENSIONS },
  });
  const values = result.embeddings?.[0]?.values;
  if (!values?.length) throw new Error('Embedding model returned no values');
  return values;
}

function vectorLiteral(values: number[]): string {
  return `[${values.join(',')}]`;
}

/** Upsert embeddings for one business, replacing any prior chunks for the entity. */
export async function upsertEmbeddings(
  businessId: string,
  chunks: EmbeddingChunk[],
): Promise<number> {
  if (!chunks.length) return 0;
  const admin = requireAdminClient();
  let indexed = 0;

  for (const chunk of chunks) {
    try {
      const embedding = await embedText(chunk.content);
      const { error } = await admin.from('business_embeddings').upsert(
        {
          business_id: businessId,
          entity_type: chunk.entity_type,
          entity_id: chunk.entity_id,
          content: chunk.content,
          metadata: chunk.metadata,
          embedding: vectorLiteral(embedding),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'business_id,entity_type,entity_id' },
      );
      if (error) {
        console.warn('[rag] upsert failed', chunk.entity_type, error.message);
      } else {
        indexed += 1;
      }
    } catch (err) {
      console.warn('[rag] embed failed', chunk.entity_type, err instanceof Error ? err.message : err);
    }
  }
  return indexed;
}

/** Remove an entity's chunks (called on delete). */
export async function deleteEmbeddings(
  businessId: string,
  entityType: string,
  entityId: string,
): Promise<void> {
  const admin = requireAdminClient();
  await admin
    .from('business_embeddings')
    .delete()
    .eq('business_id', businessId)
    .eq('entity_type', entityType)
    .eq('entity_id', entityId);
}

/** Hybrid retrieval: embed the question, then search strictly within one business. */
export async function retrieve(
  businessId: string,
  question: string,
  topK = 8,
): Promise<RetrievedChunk[]> {
  const admin = requireAdminClient();
  const embedding = await embedText(question);
  const { data, error } = await admin.rpc('match_business_embeddings', {
    p_query_embedding: vectorLiteral(embedding),
    p_business_id: businessId,
    p_match_count: topK,
  });
  if (error) throw new Error(`RAG retrieval failed: ${error.message}`);
  return ((data ?? []) as RetrievedChunk[]).map((row) => ({
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    content: row.content,
    metadata: (row.metadata ?? {}) as Record<string, unknown>,
    similarity: Number(row.similarity ?? 0),
  }));
}

export function isRagConfigured(): boolean {
  return isGeminiConfigured;
}

/** Format retrieved chunks as a compact, source-labelled context block. */
export function formatContext(chunks: RetrievedChunk[]): string {
  if (!chunks.length) return 'No matching business documents were found.';
  return chunks
    .map((chunk, i) => {
      const source = sourceLabel(chunk);
      return `[${i + 1}] ${source}\n${chunk.content.slice(0, 900)}`;
    })
    .join('\n\n');
}

function sourceLabel(chunk: RetrievedChunk): string {
  const m = chunk.metadata ?? {};
  switch (chunk.entity_type) {
    case 'client':
      return `Client: ${m.name ?? chunk.entity_id}`;
    case 'transaction':
      return `Invoice #${m.invoice_no ?? chunk.entity_id}`;
    case 'product':
      return `Product: ${m.name ?? chunk.entity_id}`;
    case 'expense':
      return `Expense: ${m.category ?? chunk.entity_id}`;
    case 'document':
      return `Document: ${m.name ?? chunk.entity_id}`;
    default:
      return `${chunk.entity_type}: ${chunk.entity_id}`;
  }
}

/** Rebuild the entire searchable index for one business (admin action). */
export async function reindexBusiness(businessId: string): Promise<{
  products: number; clients: number; transactions: number; expenses: number;
}> {
  const admin = requireAdminClient();
  const chunks: EmbeddingChunk[] = [];

  const products = await fetchAllRows<Record<string, unknown>>(
    (from, to) => admin.from('products').select('id, name, sku, category, unit, selling_price, purchase_price, avg_cost, current_stock, min_stock_alert').eq('business_id', businessId).order('id').range(from, to),
    'RAG_PRODUCTS_FAILED',
  );
  for (const p of products) {
    chunks.push({
      entity_type: 'product',
      entity_id: String(p.id),
      content: `Product ${p.name} (SKU ${p.sku ?? 'none'}), category ${p.category ?? 'uncategorised'}, unit ${p.unit}. Selling price ₹${p.selling_price}, purchase cost ₹${p.purchase_price}, weighted average cost ₹${p.avg_cost}. Current stock ${p.current_stock} ${p.unit}, reorder alert at ${p.min_stock_alert}.`,
      metadata: { name: p.name, sku: p.sku, category: p.category },
    });
  }

  const clients = await fetchAllRows<Record<string, unknown>>(
    (from, to) => admin.from('contacts').select('id, name, company_name, category, phone, gstin, credit_limit, payment_terms').eq('business_id', businessId).order('id').range(from, to),
    'RAG_CLIENTS_FAILED',
  );
  for (const c of clients) {
    chunks.push({
      entity_type: 'client',
      entity_id: String(c.id),
      content: `Client ${c.name}${c.company_name ? ` of ${c.company_name}` : ''}, category ${c.category ?? 'Retailer'}, phone ${c.phone ?? 'unknown'}, GSTIN ${c.gstin ?? 'not provided'}, credit limit ₹${c.credit_limit}, payment terms ${c.payment_terms ?? 'Net 30'}.`,
      metadata: { name: c.name, company_name: c.company_name, category: c.category },
    });
  }

  const invoices = await fetchAllRows<Record<string, unknown>>(
    (from, to) => admin.from('invoices').select('id, invoice_no, date, due_date, status, total, amount_paid, balance, contacts(name)').eq('business_id', businessId).order('id').range(from, to),
    'RAG_INVOICES_FAILED',
  );
  for (const inv of invoices) {
    const c = Array.isArray(inv.contacts) ? (inv.contacts[0] as { name?: string } | undefined) : (inv.contacts as { name?: string } | null);
    chunks.push({
      entity_type: 'transaction',
      entity_id: String(inv.id),
      content: `Invoice #${inv.invoice_no} dated ${inv.date}, due ${inv.due_date ?? 'not set'}, customer ${c?.name ?? 'unknown'}, total ₹${inv.total}, paid ₹${inv.amount_paid}, balance ₹${inv.balance}, status ${inv.status}.`,
      metadata: { invoice_no: inv.invoice_no, date: inv.date, status: inv.status },
    });
  }

  const expenses = await fetchAllRows<Record<string, unknown>>(
    (from, to) => admin.from('expenses').select('id, category, amount, vendor, expense_date, notes').eq('business_id', businessId).order('id').range(from, to),
    'RAG_EXPENSES_FAILED',
  );
  for (const e of expenses) {
    chunks.push({
      entity_type: 'expense',
      entity_id: String(e.id),
      content: `Expense of ₹${e.amount} on ${e.expense_date} in category ${e.category}, vendor ${e.vendor ?? 'unspecified'}. ${e.notes ?? ''}`,
      metadata: { category: e.category, amount: e.amount, expense_date: e.expense_date },
    });
  }

  const indexed = await upsertEmbeddings(businessId, chunks);
  return {
    products: products.length ? indexed : 0,
    clients: clients.length,
    transactions: invoices.length,
    expenses: expenses.length,
  };
}

/** Build a chunk for a newly-created or updated client. */
export function clientChunk(client: Record<string, unknown>): EmbeddingChunk {
  return {
    entity_type: 'client',
    entity_id: String(client.id),
    content: `Client ${client.name}${client.company_name ? ` of ${client.company_name}` : ''}, category ${client.category ?? 'Retailer'}, phone ${client.phone ?? 'unknown'}, GSTIN ${client.gstin ?? 'not provided'}, credit limit ₹${client.credit_limit ?? 0}, payment terms ${client.payment_terms ?? 'Net 30'}.`,
    metadata: { name: client.name, company_name: client.company_name, category: client.category },
  };
}

export function productChunk(product: Record<string, unknown>): EmbeddingChunk {
  return {
    entity_type: 'product',
    entity_id: String(product.id),
    content: `Product ${product.name} (SKU ${product.sku ?? 'none'}), category ${product.category ?? 'uncategorised'}, unit ${product.unit}. Selling price ₹${product.selling_price}, purchase cost ₹${product.purchase_price}, weighted average cost ₹${product.avg_cost}. Current stock ${product.current_stock}.`,
    metadata: { name: product.name, sku: product.sku, category: product.category },
  };
}

export function transactionChunk(invoice: Record<string, unknown>): EmbeddingChunk {
  const c = Array.isArray(invoice.contacts) ? (invoice.contacts[0] as { name?: string } | undefined) : (invoice.contacts as { name?: string } | null);
  return {
    entity_type: 'transaction',
    entity_id: String(invoice.id),
    content: `Invoice #${invoice.invoice_no ?? invoice.bill_no} dated ${invoice.date}, customer ${c?.name ?? 'unknown'}, total ₹${invoice.total}, paid ₹${invoice.amount_paid}, balance ₹${invoice.balance}, status ${invoice.status}.`,
    metadata: { invoice_no: invoice.invoice_no ?? invoice.bill_no, date: invoice.date, status: invoice.status },
  };
}

export function expenseChunk(expense: Record<string, unknown>): EmbeddingChunk {
  return {
    entity_type: 'expense',
    entity_id: String(expense.id),
    content: `Expense of ₹${expense.amount} on ${expense.expense_date} in category ${expense.category}, vendor ${expense.vendor ?? 'unspecified'}. ${expense.notes ?? ''}`,
    metadata: { category: expense.category, amount: expense.amount, expense_date: expense.expense_date },
  };
}

/** Fire-and-forget indexing hook — never fails the originating write. */
export function indexAsync(businessId: string, chunks: EmbeddingChunk[]): void {
  if (!isRagConfigured || !chunks.length) return;
  void upsertEmbeddings(businessId, chunks).catch((err) =>
    console.warn('[rag] background indexing error', err instanceof Error ? err.message : err),
  );
}
