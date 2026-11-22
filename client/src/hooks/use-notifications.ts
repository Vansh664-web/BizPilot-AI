import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export interface NotificationItem {
  id: string;
  type: 'overdue' | 'low_stock';
  title: string;
  body: string;
  href: string;
}

/** Live alerts derived from the current business. Falls back to empty on error. */
export function useNotifications() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: NotificationItem[]; unread: number }>('/notifications');
      setItems(Array.isArray(res.items) ? res.items : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const onInvalidate = () => { void refresh(); };
    window.addEventListener('bizpilot:invalidate', onInvalidate);
    return () => window.removeEventListener('bizpilot:invalidate', onInvalidate);
  }, [refresh]);

  return { items, count: items.length, loading, refresh };
}
