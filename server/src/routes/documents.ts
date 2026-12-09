import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { env } from '../env';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { embedText } from '../services/ragService';
import { getContext, requireAuth, requireBusiness, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';

export const documentsRouter = Router();

const ALLOWED_MIME_TYPES = ['text/plain', 'text/csv', 'application/json', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf'] as const;
const uploadSchema = z.object({
  name: z.string().trim().min(1).max(200),
  mimeType: z.enum(ALLOWED_MIME_TYPES).default('text/plain'),
  contentBase64: z.string().min(1).max(15_000_000),
});

function chunkText(text: string, size = 1200, overlap = 150): string[] {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(start + size, clean.length);
    if (end < clean.length) {
      const slice = clean.slice(start, end);
      const breakAt = Math.max(slice.lastIndexOf('\n'), slice.lastIndexOf('. '), slice.lastIndexOf(' '));
      if (breakAt > size / 2) end = start + breakAt + 1;
    }
    const part = clean.slice(start, end).trim();
    if (part) chunks.push(part);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

const vectorLiteral = (values: number[]) => `[${values.join(',')}]`;

async function extractText(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType.startsWith('text/') || mimeType === 'application/json' || mimeType === 'application/csv') {
    return buffer.toString('utf8');
  }
  if (mimeType.startsWith('image/') || mimeType === 'application/pdf') {
    if (!env.GEMINI_API_KEY) throw new AppError(503, 'AI_NOT_CONFIGURED', 'Gemini is required to read this document.');
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const result = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: [{ role: 'user', parts: [
        { inlineData: { data: buffer.toString('base64'), mimeType } },
        { text: 'Extract every piece of text from this document. Return only the extracted text, preserving headings and line breaks. Do not summarize.' },
      ] }],
    });
    return (result.text || '').trim();
  }
  throw new AppError(415, 'UNSUPPORTED_FILE', 'Upload a text, CSV, JSON, image or PDF document.');
}

documentsRouter.get('/', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const { data, error } = await requireAdminClient()
      .from('business_documents')
      .select('id, name, mime_type, size_bytes, status, created_at')
      .eq('business_id', ctx.businessId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw new AppError(500, 'DOCUMENTS_FETCH_FAILED', error.message);
    res.json({ data: data ?? [] });
  } catch (err) {
    next(err);
  }
});

documentsRouter.post('/', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), validateBody(uploadSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const body = req.body as z.infer<typeof uploadSchema>;
    const admin = requireAdminClient();
    const buffer = Buffer.from(body.contentBase64, 'base64');
    const text = await extractText(buffer, body.mimeType);
    const chunks = chunkText(text);

    const { data: doc, error } = await admin.from('business_documents').insert({
      business_id: ctx.businessId,
      name: body.name,
      mime_type: body.mimeType,
      size_bytes: buffer.length,
      extracted_text: text,
      status: chunks.length ? 'ready' : 'failed',
      uploaded_by: ctx.userId,
    }).select('id, name, mime_type, size_bytes, status, created_at').maybeSingle();
    if (error || !doc) throw new AppError(500, 'DOCUMENT_SAVE_FAILED', error?.message ?? 'Could not save document.');

    let indexed = 0;
    for (let i = 0; i < chunks.length; i += 1) {
      const { data: chunk, error: chunkError } = await admin.from('document_chunks').insert({
        business_id: ctx.businessId,
        document_id: doc.id,
        chunk_index: i,
        content: chunks[i],
      }).select('id').maybeSingle();
      if (chunkError || !chunk) continue;
      try {
        const embedding = vectorLiteral(await embedText(chunks[i]));
        await admin.from('document_chunks').update({ embedding }).eq('id', chunk.id);
        await admin.from('business_embeddings').upsert({
          business_id: ctx.businessId,
          entity_type: 'document',
          entity_id: chunk.id,
          content: chunks[i],
          metadata: { document_id: doc.id, document_name: doc.name, chunk_index: i },
          embedding,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'business_id,entity_type,entity_id' });
        indexed += 1;
      } catch (err) {
        console.warn('[documents] embed failed', err instanceof Error ? err.message : err);
      }
    }
    await admin.from('audit_log').insert({
      business_id: ctx.businessId,
      user_id: ctx.userId,
      action: 'document_upload',
      entity: 'business_documents',
      entity_id: doc.id,
      meta: { name: doc.name, chunks: chunks.length, indexed },
    });
    res.status(201).json({ data: { ...doc, chunks: chunks.length, indexed } });
  } catch (err) {
    next(err);
  }
});

documentsRouter.get('/:id', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const { data: doc, error } = await admin.from('business_documents')
      .select('id, name, mime_type, size_bytes, extracted_text, status, created_at')
      .eq('id', req.params.id).eq('business_id', ctx.businessId).maybeSingle();
    if (error || !doc) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    const { data: chunks } = await admin.from('document_chunks')
      .select('id, chunk_index, content').eq('document_id', doc.id).order('chunk_index').limit(200);
    res.json({ data: { ...doc, chunks: chunks ?? [] } });
  } catch (err) {
    next(err);
  }
});

documentsRouter.delete('/:id', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const { data: chunks } = await admin.from('document_chunks')
      .select('id').eq('document_id', req.params.id).eq('business_id', ctx.businessId);
    if (chunks?.length) {
      await admin.from('business_embeddings').delete()
        .eq('business_id', ctx.businessId).eq('entity_type', 'document')
        .in('entity_id', chunks.map((c) => c.id));
    }
    const { error } = await admin.from('business_documents').delete().eq('id', req.params.id).eq('business_id', ctx.businessId);
    if (error) throw new AppError(500, 'DOCUMENT_DELETE_FAILED', error.message);
    await admin.from('audit_log').insert({
      business_id: ctx.businessId, user_id: ctx.userId,
      action: 'document_delete', entity: 'business_documents', entity_id: req.params.id, meta: {},
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
