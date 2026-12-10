import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/use-auth';
import { SoundManager } from '@/lib/sound-manager';

export interface NotificationItem {
  id: string;
  type: 'overdue' | 'low_stock';
  title: string;
  body: string;
  href: string;
}

/** Live alerts derived from the current business. Falls back to empty on error. */
export function useNotifications() {
  const { session } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const prevCount = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    // Wait for auth/guest session: the first paint used to fire this request
    // before the token was ready and logged a 401 in the console.
    if (!session) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ items: NotificationItem[]; unread: number }>('/notifications');
      const next = Array.isArray(res.items) ? res.items : [];
      setItems(next);
      if (prevCount.current !== null && next.length > prevCount.current) {
        SoundManager.play('notification');
      }
      prevCount.current = next.length;
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { if (session) void refresh(); }, [refresh, session]);
  useEffect(() => {
    const onInvalidate = () => { void refresh(); };
    window.addEventListener('bizpilot:invalidate', onInvalidate);
    return () => window.removeEventListener('bizpilot:invalidate', onInvalidate);
  }, [refresh]);

  return { items, count: items.length, loading, refresh };
}
