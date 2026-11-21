import { Router } from 'express';
import { requireAuth, requireBusiness, requireRole, getContext } from '../middleware/auth';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { AppError } from '../middleware/error';
import { countRows } from '../lib/paginate';
import { seedDemoData } from '../lib/demo-data';

export const demoRouter = Router();

async function hasTransactions(admin: ReturnType<typeof requireAdminClient>, businessId: string): Promise<boolean> {
  const count = await countRows(
    () => admin.from('invoices').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
    'DEMO_STATUS_FAILED',
  );
  return count > 0;
}

/** GET /api/demo/status — true when the business has no transactions yet. */
demoRouter.get('/status', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const admin = requireAdminClient();
    const businessId = getContext(req).businessId;
    const hasData = await hasTransactions(admin, businessId);
    res.json({ hasData });
  } catch (err) {
    next(err);
  }
});

/** POST /api/demo/data — seed a realistic 90-day wholesale dataset once. */
demoRouter.post('/data', requireAuth, requireBusiness, requireRole('owner', 'admin', 'accountant'), async (req, res, next) => {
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
