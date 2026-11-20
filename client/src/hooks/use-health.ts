import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export interface Health {
  ok: boolean;
  name: string;
  version: string;
  phase: string;
  env: string;
  services: {
    supabase: 'configured' | 'missing';
    gemini: 'configured' | 'missing';
  };
  time: string;
}

export type HealthState = 'loading' | 'live' | 'offline';

export function useHealth() {
  const [health, setHealth] = useState<Health | null>(null);
  const [state, setState] = useState<HealthState>('loading');

  const load = useCallback(async () => {
    setState('loading');
    try {
      const data = await apiFetch<Health>('/health');
      setHealth(data);
      setState('live');
    } catch {
      setState('offline');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { health, state, reload: load };
}
