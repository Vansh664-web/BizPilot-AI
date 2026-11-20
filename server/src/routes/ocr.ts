import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { env } from '../env';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';

const ocrSaveSchema = z.object({
  lines: z.array(
    z.object({
      product_name: z.string().trim().min(1),
      quantity: z.number().gt(0),
      unit: z.enum(['pcs', 'kg', 'meters', 'rolls', 'boxes', 'units']),
      unit_price: z.number().gte(0),
      gst_rate: z.number().gte(0).lte(28),
    }),
  ).min(1),
  contact_id: z.string().uuid().nullable().optional(),
  transport_cost: z.number().gte(0).default(0),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const ocrRouter = Router();

/** POST /api/ocr/save — persist the user-verified OCR extraction as a purchase. */
ocrRouter.post('/save', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), validateBody(ocrSaveSchema), async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const body = req.body as z.infer<typeof ocrSaveSchema>;

    const { data: products } = await admin
      .from('products')
      .select('id, name')
      .eq('business_id', ctx.businessId)
      .eq('is_active', true)
      .limit(500);
    const names = new Map((products ?? []).map((p) => [String(p.name).trim().toLowerCase(), p.id]));
    const matched = body.lines
      .map((l) => ({ ...l, product_id: names.get(String(l.product_name).trim().toLowerCase()) }))
      .filter((l) => l.product_id);

    if (!matched.length) {
      throw new AppError(400, 'OCR_NO_CATALOGUE_MATCH', 'None of the extracted items matched your catalogue.');
    }

    const { data: pur, error } = await admin
      .from('purchases')
      .insert({
        business_id: ctx.businessId,
        contact_id: body.contact_id ?? null,
        freight_inward: body.transport_cost,
        notes: body.notes ?? null,
      })
      .select('id')
      .maybeSingle();
    if (error || !pur?.id) throw new AppError(500, 'OCR_SAVE_FAILED', error?.message ?? 'Failed to save purchase.');

    await admin.from('purchase_items').insert(
      matched.map((m) => ({
        business_id: ctx.businessId,
        purchase_id: pur.id,
        product_id: m.product_id,
        description: m.product_name,
        qty: m.quantity,
        unit: m.unit,
        rate: m.unit_price,
        gst_rate: m.gst_rate,
        line_total: Math.round(m.unit_price * m.quantity * 100) / 100,
        landed_unit_cost: m.unit_price,
      })),
    );
    res.status(201).json({ id: pur.id, count: matched.length });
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
ocrRouter.post('/parse', requireAuth, validateBody(ocrParseSchema), async (req, res, next) => {
  try {
    if (!env.GEMINI_API_KEY) {
      throw new AppError(503, 'GEMINI_NOT_CONFIGURED', 'Gemini is not configured. Add GEMINI_API_KEY to server/.env.');
    }
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const systemInstruction = `Extract structured data from images of supplier bills / invoices.
Always reply with JSON only.

Extract:
- "supplier_name": the seller/supplier name as written on the bill
- "date": the bill date as "YYYY-MM-DD" (use today if missing)
- "lines": array of line items [{ "product_name": text, "quantity": number, "unit": "pcs"|"kg"|"meters"|"rolls"|"boxes"|"units", "unit_price": number, "gst_rate": number }]
- "total_amount": final amount as number
- "notes": short free-text summary for user verification

Rules: numbers without commas or currency symbols, decimal point only. unit must be one of pcs, kg, meters, rolls, boxes, units.`;

    const result = await ai.models.generateContent({
      model: env.GEMINI_MODEL || 'gemini-2.5-flash',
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
      (l: unknown): l is { product_name: string; quantity: number; unit: 'pcs'|'kg'|'meters'|'rolls'|'boxes'|'units'; unit_price: number; gst_rate: number } =>
        Boolean(l) && typeof (l as { product_name?: string })?.product_name === 'string' &&
        String((l as { product_name?: string }).product_name).trim().length > 0 &&
        typeof (l as { quantity?: number })?.quantity === 'number',
    );
    if (!lines.length) {
      throw new AppError(422, 'OCR_NO_LINES', 'No line items extracted from the image.');
    }
    res.json({
      supplier_name: typeof parsed.supplier_name === 'string' ? parsed.supplier_name : null,
      date: typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) ? parsed.date : new Date().toISOString().slice(0, 10),
      lines,
      total_amount: Number(parsed.total_amount ?? 0) || 0,
      notes: typeof parsed.notes === 'string' ? parsed.notes : null,
      contact_id: req.body.contact_id ?? null,
    });
  } catch (err) {
    next(err);
  }
});
