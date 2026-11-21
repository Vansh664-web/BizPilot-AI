import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { getContext, requireAuth, requireBusiness, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';

const router = Router();

const adjustmentSchema = z.object({
  product_id: z.string().uuid(),
  // signed qty: positive increases stock, negative decreases
  qty: z.coerce
    .number()
    .refine((v) => v !== 0, { message: 'Quantity cannot be zero.' })
    .refine((v) => Math.abs(v) <= 1_000_000, { message: 'Quantity is unrealistically large.' }),
  reason: z.string().trim().min(1).max(300),
  // optional note; if omitted use reason
  note: z.string().trim().max(500).optional().nullable(),
});

// Create a manual stock adjustment
router.post(
  '/adjustments',
  requireAuth,
  requireBusiness,
  requireRole('owner', 'admin', 'accountant'),
  validateBody(adjustmentSchema),
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const body = req.body as z.infer<typeof adjustmentSchema>;
      const admin = requireAdminClient();

      // verify product belongs to business
      const { data: product, error: pErr } = await admin
        .from('products')
        .select('id, avg_cost, current_stock')
        .eq('id', body.product_id)
        .eq('business_id', ctx.businessId)
        .maybeSingle();

      if (pErr) throw new AppError(500, 'PRODUCT_LOOKUP_FAILED', 'Could not verify product.');
      if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
      if (Number(product.current_stock ?? 0) + body.qty < -0.001) {
        throw new AppError(422, 'INSUFFICIENT_STOCK', 'That reduction would take stock below zero.');
      }

      const noteText = body.note?.trim() || body.reason.trim();

      const { data, error } = await admin
        .from('stock_movements')
        .insert({
          business_id: ctx.businessId,
          product_id: body.product_id,
          type: 'adjustment',
          qty: body.qty,
          unit_cost: Number(product.avg_cost ?? 0), // use current avg cost for valuation
          reference_type: 'manual_adjustment',
          reference_id: null,
          note: noteText,
          created_by: ctx.userId,
        })
        .select('*')
        .maybeSingle();

      if (error) {
        throw new AppError(500, 'STOCK_ADJUSTMENT_FAILED', 'Could not create stock adjustment.');
      }

      res.status(201).json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// List movements for a product
router.get(
  '/products/:productId/movements',
  requireAuth,
  requireBusiness,
  async (req, res, next) => {
    try {
      const ctx = getContext(req);
      const productId = req.params.productId as string;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) {
        throw new AppError(400, 'INVALID_ID', 'productId must be a valid UUID.');
      }
      const admin = requireAdminClient();

      // ensure product belongs to business
      const { data: product } = await admin
        .from('products')
        .select('id')
        .eq('id', productId)
        .eq('business_id', ctx.businessId)
        .maybeSingle();
      if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found.');

      const limit = Math.min(Number(req.query.limit) || 200, 500);
      const { data, error } = await admin
        .from('stock_movements')
        .select('*')
        .eq('business_id', ctx.businessId)
        .eq('product_id', productId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        throw new AppError(500, 'MOVEMENTS_FETCH_FAILED', 'Could not load stock movements.');
      }

      res.json({ data: data ?? [] });
    } catch (err) {
      next(err);
    }
  },
);

export const stockMovementsRouter = router;
