import type { Health, HealthState } from '@/hooks/use-health';

export type ServiceStatus = 'ready' | 'missing' | 'offline' | 'checking';

export interface ServiceInfo {
  key: 'api' | 'supabase' | 'gemini';
  label: string;
  description: string;
  status: ServiceStatus;
}

export function getServiceStatuses(state: HealthState, health: Health | null): ServiceInfo[] {
  const api: ServiceStatus =
    state === 'live' ? 'ready' : state === 'loading' ? 'checking' : 'offline';

  const remote = (flag: 'configured' | 'missing' | undefined): ServiceStatus => {
    if (state === 'loading') return 'checking';
    if (state === 'offline') return 'offline';
    return flag === 'configured' ? 'ready' : 'missing';
  };

  return [
    {
      key: 'api',
      label: 'API server',
      description: 'Express 5 · /api/health',
      status: api,
    },
    {
      key: 'supabase',
      label: 'Supabase',
      description: 'Postgres · Auth · Storage · RLS',
      status: remote(health?.services.supabase),
    },
    {
      key: 'gemini',
      label: 'Gemini',
      description: 'Insights · chat · OCR parsing',
      status: remote(health?.services.gemini),
    },
  ];
}

export function statusLabel(status: ServiceStatus): string {
  switch (status) {
    case 'ready':
      return 'Ready';
    case 'missing':
      return 'Add keys';
    case 'offline':
      return 'Offline';
    case 'checking':
      return 'Checking';
  }
}

export function statusTone(status: ServiceStatus): string {
  switch (status) {
    case 'ready':
      return 'border-success/20 bg-success/10 text-success';
    case 'missing':
      return 'border-warning/30 bg-warning/10 text-amber-700';
    case 'offline':
      return 'border-destructive/20 bg-destructive/10 text-destructive';
    case 'checking':
      return 'border-border bg-muted text-muted-foreground';
  }
}

export function readyCount(services: ServiceInfo[]): number {
  return services.filter((service) => service.status === 'ready').length;
}
