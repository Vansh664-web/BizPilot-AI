import { Router } from 'express';
import { requireBusiness, getContext } from '../middleware/auth';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { AppError } from '../middleware/error';
import { seedDemoData } from '../lib/demo-data';

export const demoRouter = Router();

async function hasTransactions(admin: ReturnType<typeof requireAdminClient>, businessId: string): Promise<boolean> {
  const { data, error } = await admin
    .from('invoices')
    .select('id', { count: 'exact' })
    .eq('business_id', businessId);
  if (error) throw new AppError(500, 'DEMO_STATUS_FAILED', error.message);
  return (data as unknown as Array<{ count: number }> | null)?.[0]?.count !== 0;
}

/** GET /api/demo/status — true when the business has no transactions yet. */
demoRouter.get('/status', requireBusiness, async (req, res, next) => {
  try {
    const admin = requireAdminClient();
    const businessId = getContext(req).businessId;
    const hasData = await hasTransactions(admin, businessId);
    res.json({ hasData });
  } catch (err) {
    next(err);
  }
});

/** POST /api/demo/data — seed a realistic 90-day wholesale dataset. */
demoRouter.post('/data', requireBusiness, async (req, res, next) => {
  try {
    const admin = requireAdminClient();
    const businessId = getContext(req).businessId;
    if (await hasTransactions(admin, businessId)) {
      throw new AppError(409, 'HAS_DATA', 'This business already has transactions.');
    }
    const seeded = await seedDemoData(admin, businessId);
    res.json({ seeded: true, ...seeded });
  } catch (err) {
    next(err);
  }
});
