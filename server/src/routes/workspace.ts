import { Router } from 'express';
import { z } from 'zod';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { validateBody } from '../middleware/validate';

const businessSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    businessType: z.enum(['shop', 'wholesaler', 'manufacturer', 'distributor', 'other']),
    gstin: z.string().trim().max(30).optional().nullable(),
    state: z.string().trim().max(40).optional().nullable(),
    addressLine1: z.string().trim().max(120).optional().nullable(),
    addressLine2: z.string().trim().max(120).optional().nullable(),
    city: z.string().trim().max(80).optional().nullable(),
    pincode: z.string().trim().max(10).optional().nullable(),
  })
  .refine(
    (v) => v.gstin === undefined || v.gstin === null || v.gstin.length === 0 || v.gstin.length >= 15,
    { message: 'GSTIN must be 15 characters' },
  );

const router = Router();

/** GET /api/me — signed-in user + the businesses they belong to (any role). */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth;
    if (!auth) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
    }
    const { data, error } = await requireAdminClient()
      .from('business_members')
      .select(
        `role,
        business:businesses(id, name, business_type, currency, gstin, state, created_at)`,
      )
      .eq('user_id', auth.userId);
    if (error || !data) {
      throw new AppError(500, 'WORKSPACE_LOOKUP_FAILED', 'Could not load your workspace.');
    }
    interface Row {
      role: string;
      business: {
        id: string;
        name: string;
        business_type: string;
        currency: string;
        gstin: string | null;
        state: string | null;
        created_at: string;
      } | null;
    }
    const rows = data as unknown as Row[];
    const businesses: NonNullable<Row['business']>[] = [];
    for (const row of rows) {
      if (!row.business) continue;
      if (!businesses.some((b) => b?.id === row.business?.id)) businesses.push(row.business);
    }
    res.json({ user: { id: auth.userId, email: auth.email }, businesses });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/businesses — create the first business for a user.
 * Server-side insert: owner_id is always the caller's auth uid, never the body.
 */
router.post(
  '/businesses',
  requireAuth,
  validateBody(businessSchema),
  async (req, res, next) => {
    try {
      const auth = req.auth;
      if (!auth) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
      }
      const admin = requireAdminClient();
      const bizInput = req.body;

      const { data: biz, error: bizErr } = await admin
        .from('businesses')
        .insert({
          owner_id: auth.userId,
          name: bizInput.name,
          business_type: bizInput.businessType,
          currency: 'INR',
          gstin: bizInput.gstin || null,
          state: bizInput.state || null,
          address_line1: bizInput.addressLine1 || null,
          address_line2: bizInput.addressLine2 || null,
          city: bizInput.city || null,
          pincode: bizInput.pincode || null,
        })
        .select('id')
        .maybeSingle();
      if (bizErr || !biz?.id) {
        throw new AppError(500, 'BUSINESS_CREATE_FAILED', 'Could not create your business.');
      }

      const { data: member } = await admin
        .from('business_members')
        .insert({
          business_id: biz.id,
          user_id: auth.userId,
          role: 'owner',
        })
        .select('id')
        .maybeSingle();
      if (!member) {
        await admin.from('businesses').delete().eq('id', biz.id);
        throw new AppError(500, 'BUSINESS_CREATE_FAILED', 'Could not create your business.');
      }

      // Point the user's default business at this one.
      await admin
        .from('profiles')
        .update({ default_business_id: biz.id })
        .eq('id', auth.userId)
        .select()
        .maybeSingle();

      res.json({ id: biz.id, name: bizInput.name, businessType: bizInput.businessType });
    } catch (err) {
      next(err);
    }
  },
);

export const workspaceRouter = router;
