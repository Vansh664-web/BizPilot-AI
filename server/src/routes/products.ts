import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { getContext, requireAuth, requireBusiness, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { indexAsync, productChunk } from '../services/ragService';
import { validateBody, validateQuery } from '../middleware/validate';
import type { RequestContext } from '../types/context';

const router = Router();

const productCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  sku: z.string().trim().max(80).optional().nullable(),
  category: z.string().trim().max(80).optional().nullable(),
  hsn_code: z.string().trim().max(20).optional().nullable(),
  unit: z.enum(['pcs', 'kg', 'meters', 'rolls', 'boxes']).default('pcs'),
  purchase_price: z.coerce.number().min(0).default(0),
  selling_price: z.coerce.number().min(0).default(0),
  gst_rate: z.coerce.number().min(0).max(28).default(18),
  min_stock_alert: z.coerce.number().min(0).default(0),
  is_active: z.boolean().optional().default(true),
});

const productUpdateSchema = productCreateSchema.partial();

const listQuerySchema = z.object({
  search: z.string().optional().default(''),
  category: z.string().optional().default(''),
  stockStatus: z.enum(['all', 'in_stock', 'low_stock', 'out_of_stock']).optional().default('all'),
});

function normalizeNullable(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

router.get(
  '/',
  requireAuth,
  requireBusiness,
  validateQuery(listQuerySchema),
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const q = res.locals.query as z.infer<typeof listQuerySchema>;
      const admin = requireAdminClient();

      let query = admin
        .from('products')
        .select('*')
        .eq('business_id', ctx.businessId)
        .order('name', { ascending: true });

      if (q.search && q.search.trim()) {
        const term = q.search.trim();
        // Escape PostgREST ilike wildcards % and _ to prevent query injection.
        const escaped = term.replace(/[%_]/g, '\\$&');
        query = query.or(`name.ilike.%${escaped}%,sku.ilike.%${escaped}%`);
      }
      if (q.category && q.category.trim()) {
        query = query.eq('category', q.category.trim());
      }

      const { data, error } = await query;
      if (error) {
        throw new AppError(500, 'PRODUCTS_FETCH_FAILED', 'Could not load products.');
      }

      let products = (data ?? []) as Array<Record<string, unknown>>;

      // filter by stock status
      if (q.stockStatus && q.stockStatus !== 'all') {
        products = products.filter((p) => {
          const stock = Number(p.current_stock ?? 0);
          const minAlert = Number(p.min_stock_alert ?? 0);
          if (q.stockStatus === 'out_of_stock') return stock <= 0;
          if (q.stockStatus === 'low_stock') return stock > 0 && stock <= minAlert;
          if (q.stockStatus === 'in_stock') return stock > minAlert;
          return true;
        });
      }

      res.json({ data: products });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/',
  requireAuth,
  requireBusiness,
  requireRole('owner', 'admin', 'accountant'),
  validateBody(productCreateSchema),
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const body = req.body as z.infer<typeof productCreateSchema>;
      const admin = requireAdminClient();

      const insert = {
        business_id: ctx.businessId,
        name: body.name,
        sku: normalizeNullable(body.sku),
        category: normalizeNullable(body.category),
        hsn_code: normalizeNullable(body.hsn_code),
        unit: body.unit,
        purchase_price: body.purchase_price,
        selling_price: body.selling_price,
        gst_rate: body.gst_rate,
        min_stock_alert: body.min_stock_alert,
        is_active: body.is_active ?? true,
      };

      const { data, error } = await admin
        .from('products')
        .insert(insert)
        .select('*')
        .maybeSingle();

      if (error || !data) {
        if ((error as { code?: string } | null)?.code === '23505') {
          throw new AppError(409, 'PRODUCT_DUPLICATE', 'A product with this SKU already exists in your business.');
        }
        throw new AppError(500, 'PRODUCT_CREATE_FAILED', 'Could not create product.');
      }

      indexAsync(ctx.businessId, [productChunk(data)]);
      res.status(201).json({ data });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  '/:id',
  requireAuth,
  requireBusiness,
  requireRole('owner', 'admin', 'accountant'),
  validateBody(productUpdateSchema),
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const id = req.params.id as string;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        throw new AppError(400, 'INVALID_ID', 'id must be a valid UUID.');
      }
      const body = req.body as z.infer<typeof productUpdateSchema>;
      const admin = requireAdminClient();

      const update: Record<string, unknown> = {};
      if (body.name !== undefined) update.name = body.name;
      if (body.sku !== undefined) update.sku = normalizeNullable(body.sku);
      if (body.category !== undefined) update.category = normalizeNullable(body.category);
      if (body.hsn_code !== undefined) update.hsn_code = normalizeNullable(body.hsn_code);
      if (body.unit !== undefined) update.unit = body.unit;
      if (body.purchase_price !== undefined) update.purchase_price = body.purchase_price;
      if (body.selling_price !== undefined) update.selling_price = body.selling_price;
      if (body.gst_rate !== undefined) update.gst_rate = body.gst_rate;
      if (body.min_stock_alert !== undefined) update.min_stock_alert = body.min_stock_alert;
      if (body.is_active !== undefined) update.is_active = body.is_active;

      const { data, error } = await admin
        .from('products')
        .update(update)
        .eq('id', id)
        .eq('business_id', ctx.businessId)
        .select('*')
        .maybeSingle();

      if (error) {
        if ((error as { code?: string } | null)?.code === '23505') {
          throw new AppError(409, 'PRODUCT_DUPLICATE', 'A product with this SKU already exists in your business.');
        }
        throw new AppError(500, 'PRODUCT_UPDATE_FAILED', 'Could not update product.');
      }
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Product not found.');

      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

const bulkImportSchema = z.object({
  rows: z.array(
    z.object({
      name: z.string().min(1),
      sku: z.string().optional().nullable(),
      category: z.string().optional().nullable(),
      unit: z.enum(['pcs', 'kg', 'meters', 'rolls', 'boxes']).optional().default('pcs'),
      purchase_price: z.coerce.number().min(0).optional().default(0),
      selling_price: z.coerce.number().min(0).optional().default(0),
      gst_rate: z.coerce.number().min(0).max(28).optional().default(18),
      min_stock_alert: z.coerce.number().min(0).optional().default(0),
    }),
  ).min(1).max(500),
});

router.post(
  '/bulk-import',
  requireAuth,
  requireBusiness,
  requireRole('owner', 'admin', 'accountant'),
  validateBody(bulkImportSchema),
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const body = req.body as z.infer<typeof bulkImportSchema>;
      const admin = requireAdminClient();

      const toInsert = body.rows.map((r) => ({
        business_id: ctx.businessId,
        name: String(r.name).trim(),
        sku: normalizeNullable(r.sku ?? null),
        category: normalizeNullable(r.category ?? null),
        unit: r.unit || 'pcs',
        purchase_price: Number(r.purchase_price ?? 0),
        selling_price: Number(r.selling_price ?? 0),
        gst_rate: Number(r.gst_rate ?? 18),
        min_stock_alert: Number(r.min_stock_alert ?? 0),
        is_active: true,
      }));

      const { data, error } = await admin.from('products').insert(toInsert).select('*');
      if (error) {
        throw new AppError(500, 'BULK_IMPORT_FAILED', error.message || 'Could not import products.');
      }
      res.status(201).json({ data: data ?? [], count: (data ?? []).length });
    } catch (err) {
      next(err);
    }
  },
);

export const productsRouter = router;
