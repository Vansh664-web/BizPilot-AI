import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { env } from '../env';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { localISODate } from '../lib/date';
import { fetchAllRows } from '../lib/paginate';
import { computeLine, round4 } from '../lib/money';
import { indexAsync, transactionChunk } from '../services/ragService';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';

const ocrSaveSchema = z.object({
  lines: z
    .array(
      z.object({
        product_id: z.string().uuid().optional().nullable(),
        product_name: z.string().trim().min(1),
        quantity: z.number().gt(0).max(1_000_000),
        unit: z.string().trim().min(1).max(20).default('pcs'),
        unit_price: z.number().gte(0).max(1_000_000),
        gst_rate: z.number().gte(0).lte(28),
      }),
    )
    .min(1)
    .max(100),
  contact_id: z.string().uuid({ message: 'Select the supplier before saving.' }),
  bill_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  transport_cost: z.number().gte(0).max(1_000_000).default(0),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const ocrRouter = Router();

/** POST /api/ocr/save — persist the user-verified extraction as a purchase. */
ocrRouter.post('/save', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), validateBody(ocrSaveSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const body = req.body as z.infer<typeof ocrSaveSchema>;

    const { data: contact, error: contactErr } = await admin
      .from('contacts')
      .select('id, type, name')
      .eq('id', body.contact_id)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (contactErr || !contact || contact.type !== 'supplier') {
      throw new AppError(404, 'SUPPLIER_NOT_FOUND', 'Select a supplier from this business.');
    }

    // Resolve product ids server-side: a matched id must belong to this business,
    // otherwise fall back to an exact catalogue-name match.
    const products = await fetchAllRows<{ id: string; name: string; avg_cost: number }>(
      (from, to) =>
        admin
          .from('products')
          .select('id, name, avg_cost')
          .eq('business_id', ctx.businessId)
          .eq('is_active', true)
          .order('id', { ascending: true })
          .range(from, to),
      'OCR_PRODUCTS_FAILED',
    );
    const byId = new Map(products.map((p) => [String(p.id), p]));
    const byName = new Map(
      products.map((p) => [String(p.name).trim().toLowerCase(), String(p.id)]),
    );
    const resolved = body.lines.map((line) => {
      const id =
        (line.product_id && byId.has(line.product_id) ? line.product_id : null) ??
        byName.get(line.product_name.trim().toLowerCase()) ??
        null;
      return { line, id };
    });
    if (resolved.some((r) => !r.id)) {
      throw new AppError(
        422,
        'OCR_PRODUCT_UNMATCHED',
        'Every extracted line must be matched to a product in your catalogue.',
      );
    }

    const { data: billNo, error: noErr } = await admin.rpc('fn_next_doc_no', {
      p_business_id: ctx.businessId,
      p_kind: 'PUR',
    });
    if (noErr || !billNo) throw new AppError(500, 'DOC_NO_FAILED', 'Could not allocate a bill number.');

    const computedLines = resolved.map(({ line, id }) => {
      const product = byId.get(id as string);
      const computed = computeLine(
        {
          qty: line.quantity,
          rate: line.unit_price,
          gstRate: line.gst_rate,
          unitCost: Number(product?.avg_cost ?? line.unit_price),
        },
        false,
      );
      return { line, id: id as string, computed };
    });
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const total = r2(computedLines.reduce((a, l) => a + l.computed.lineTotal, 0) + body.transport_cost);

    const { data: pur, error } = await admin
      .from('purchases')
      .insert({
        business_id: ctx.businessId,
        bill_no: billNo,
        contact_id: body.contact_id,
        date: body.bill_date ?? localISODate(),
        status: 'sent',
        freight_inward: body.transport_cost,
        notes: body.notes ?? null,
        total,
      })
      .select('id')
      .maybeSingle();
    if (error || !pur?.id) throw new AppError(500, 'OCR_SAVE_FAILED', error?.message ?? 'Failed to save purchase.');

    const { error: itemErr } = await admin.from('purchase_items').insert(
      computedLines.map(({ line, id, computed }) => ({
        business_id: ctx.businessId,
        purchase_id: pur.id,
        product_id: id,
        description: line.product_name,
        qty: line.quantity,
        unit: line.unit,
        rate: line.unit_price,
        gst_rate: line.gst_rate,
        discount_amount: computed.discountAmount,
        taxable_value: computed.taxableValue,
        cgst_amount: computed.cgst,
        sgst_amount: computed.sgst,
        igst_amount: computed.igst,
        tax_amount: computed.tax,
        line_total: computed.lineTotal,
        landed_unit_cost: round4(computed.taxableValue / line.quantity),
      })),
    );
    if (itemErr) throw new AppError(500, 'OCR_ITEMS_FAILED', itemErr.message);

    indexAsync(ctx.businessId, [transactionChunk({
      id: pur.id,
      bill_no: billNo,
      date: body.bill_date ?? localISODate(),
      total,
      amount_paid: 0,
      balance: total,
      status: 'sent',
      contacts: [{ name: contact.name }],
    })]);
    res.status(201).json({ id: pur.id, bill_no: billNo, count: resolved.length });
  } catch (err) {
    next(err);
  }
});

const ocrParseSchema = z.object({
  image_b64: z.string().min(50).max(6_000_000),
  mime_type: z.enum(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']).default('image/jpeg'),
  supplier_name_hint: z.string().max(160).nullable().optional(),
  contact_id: z.string().uuid().nullable().optional(),
}).strict();

/** POST /api/ocr/parse — extract structured data from a supplier-bill image. */
ocrRouter.post('/parse', requireAuth, requireBusiness, validateBody(ocrParseSchema), async (req, res, next) => {
  try {
    if (!env.GEMINI_API_KEY) {
      throw new AppError(503, 'GEMINI_NOT_CONFIGURED', 'Gemini is not configured. Add GEMINI_API_KEY to server/.env.');
    }
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const systemInstruction = `Extract structured data from images of supplier bills / invoices.
Always reply with JSON only.

Extract:
- "supplier_name": the seller/supplier name as written on the bill
- "supplier_gstin": the seller's 15-character GSTIN exactly as printed, or null if not visible
- "date": the bill date as "YYYY-MM-DD" (use today if missing)
- "lines": array of line items [{ "product_name": text, "quantity": number, "unit": "pcs"|"kg"|"meters"|"rolls"|"boxes"|"units", "unit_price": number, "gst_rate": number }]
- "total_amount": final amount as number
- "notes": short free-text summary for user verification

Rules: numbers without commas or currency symbols, decimal point only. unit must be one of pcs, kg, meters, rolls, boxes, units.`;

    const result = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            { text: `Supplier name hint (optional): ${req.body.supplier_name_hint ?? 'none'}. Extract the structured data.` },
            { inlineData: { mimeType: req.body.mime_type, data: req.body.image_b64 } },
          ],
        },
      ],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            supplier_name: { type: 'STRING' },
            supplier_gstin: { type: 'STRING' },
            date: { type: 'STRING' },
            lines: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  product_name: { type: 'STRING' },
                  quantity: { type: 'NUMBER' },
                  unit: { type: 'STRING', enum: ['pcs', 'kg', 'meters', 'rolls', 'boxes', 'units'] },
                  unit_price: { type: 'NUMBER' },
                  gst_rate: { type: 'NUMBER' },
                },
                required: ['product_name', 'quantity', 'unit', 'unit_price', 'gst_rate'],
              },
            },
            total_amount: { type: 'NUMBER' },
            notes: { type: 'STRING' },
          },
          required: ['supplier_name', 'lines'],
        },
        temperature: 0.05,
        maxOutputTokens: 4000,
      },
    });

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse((result.text ?? '').trim());
    } catch {
      throw new AppError(500, 'OCR_PARSE_FAILED', 'The AI response could not be parsed. Retry with a clearer image.');
    }
    const rawLines = Array.isArray(parsed.lines) ? parsed.lines : [];
    const lines = rawLines.filter(
      (l: unknown): l is {
        product_name: string;
        quantity: number;
        unit: 'pcs' | 'kg' | 'meters' | 'rolls' | 'boxes' | 'units';
        unit_price: number;
        gst_rate: number;
      } =>
        Boolean(l) &&
        typeof (l as { product_name?: string })?.product_name === 'string' &&
        String((l as { product_name?: string }).product_name).trim().length > 0 &&
        typeof (l as { quantity?: number })?.quantity === 'number',
    );
    if (!lines.length) {
      throw new AppError(422, 'OCR_NO_LINES', 'No line items extracted from the image.');
    }
    res.json({
      supplier_name: typeof parsed.supplier_name === 'string' ? parsed.supplier_name : null,
      supplier_gstin: typeof parsed.supplier_gstin === 'string' && parsed.supplier_gstin.trim()
        ? parsed.supplier_gstin.trim().toUpperCase()
        : null,
      date: typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) ? parsed.date : localISODate(),
      lines,
      total_amount: Number(parsed.total_amount ?? 0) || 0,
      notes: typeof parsed.notes === 'string' ? parsed.notes : null,
      contact_id: req.body.contact_id ?? null,
    });
  } catch (err) {
    next(err);
  }
});
