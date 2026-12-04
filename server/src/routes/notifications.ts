import { Router } from 'express';
import { requireAdminClient } from '../lib/supabaseAdmin';
import { localISODate } from '../lib/date';
import { fetchAllRows } from '../lib/paginate';
import { getContext, requireAuth, requireBusiness } from '../middleware/auth';

export interface NotificationItem {
  id: string;
  type: 'overdue' | 'low_stock';
  title: string;
  body: string;
  href: string;
}

/** Real alerts derived from live tenant data — no static counts. */
export const notificationsRouter = Router();

notificationsRouter.get('/notifications', requireAuth, requireBusiness, async (req, res, next) => {
  try {
    const ctx = getContext(req);
    const admin = requireAdminClient();
    const today = localISODate();

    const [overdue, products] = await Promise.all([
      fetchAllRows<Record<string, unknown>>(
        (from, to) => admin
          .from('invoices')
          .select('id, invoice_no, due_date, balance, contacts(name)')
          .eq('business_id', ctx.businessId)
          .gt('balance', 0.01)
          .lt('due_date', today)
          .not('status', 'in', '(draft,cancelled)')
          .order('due_date', { ascending: true })
          .range(from, to),
        'NOTIFICATIONS_INVOICES_FAILED',
      ),
      fetchAllRows<Record<string, unknown>>(
        (from, to) => admin
          .from('products')
          .select('id, name, current_stock, min_stock_alert')
          .eq('business_id', ctx.businessId)
          .eq('is_active', true)
          .range(from, to),
        'NOTIFICATIONS_PRODUCTS_FAILED',
      ),
    ]);

    const items: NotificationItem[] = [];
    for (const inv of overdue.slice(0, 20)) {
      const contact = Array.isArray(inv.contacts) ? (inv.contacts[0] as { name?: string } | undefined) : (inv.contacts as { name?: string } | null);
      items.push({
        id: `overdue-${String(inv.id)}`,
        type: 'overdue',
        title: `Overdue invoice ${String(inv.invoice_no ?? '')}`.trim(),
        body: `${contact?.name ?? 'Client'} · ₹${Number(inv.balance ?? 0).toLocaleString('en-IN')} due since ${String(inv.due_date ?? '')}`,
        href: `/app/transactions?tx=${String(inv.id)}`,
      });
    }
    for (const p of products) {
      const stock = Number(p.current_stock ?? 0);
      const min = Number(p.min_stock_alert ?? 0);
      if (stock > min && stock > 0) continue;
      items.push({
        id: `stock-${String(p.id)}`,
        type: 'low_stock',
        title: `Low stock: ${String(p.name)}`,
        body: `${stock} unit(s) left${min > 0 ? ` · alert at ${min}` : ''}`,
        href: `/app/inventory?search=${encodeURIComponent(String(p.name))}`,
      });
    }

    const displayed = items.slice(0, 40);
    res.json({ items: displayed, unread: displayed.length });
  } catch (err) {
    next(err);
  }
});
