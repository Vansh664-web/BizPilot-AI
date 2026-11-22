import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export interface OperatorArtifact {
  id?: string;
  kind: 'purchase_order' | 'draft_invoice' | 'message';
  label: string;
  number?: string | null;
  amount?: number;
  body?: string;
  phone?: string | null;
  href?: string | null;
  meta?: Record<string, unknown>;
}

export interface OperatorAction {
  id: string;
  kind: 'restock_purchase' | 'payment_followups' | 'replenishment_invoices';
  title: string;
  summary: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  priority: 'critical' | 'high' | 'medium' | 'low';
  impactAmount: number;
  confidence: number;
  payload: Record<string, any>;
  preparedDocs: OperatorArtifact[];
  createdAt: string;
  approvedAt?: string | null;
}

export interface OperatorSnapshot {
  generatedAt: string;
  date: string;
  business: { name: string; currency: string };
  briefing: {
    headline: string;
    summary: string;
    healthScore: number;
    status: 'good' | 'watch' | 'critical';
    metrics: {
      todaySales: number;
      todayProfit: number;
      todayInvoices: number;
      collectedToday: number;
      expensesToday: number;
      overdueReceivables: number;
      totalReceivables: number;
      lowStockCount: number;
      stockValue: number;
      pendingApprovals: number;
      preparedDocs: number;
    };
    highlights: string[];
    risks: Array<{ level: 'critical' | 'warning' | 'info'; title: string; detail: string }>;
  };
  approvals: OperatorAction[];
  prepared: Array<{
    actionId: string;
    actionTitle: string;
    kind: OperatorAction['kind'];
    approvedAt: string | null;
    artifacts: OperatorArtifact[];
  }>;
}

export interface DayReport {
  date: string;
  generatedAt: string;
  headline: string;
  summary: string;
  metrics: {
    sales: number;
    cogs: number;
    expenses: number;
    netProfit: number;
    collected: number;
    invoices: number;
    unitsSold: number;
    salesChangePct: number | null;
    totalReceivables: number;
    overdueReceivables: number;
    lowStockCount: number;
  };
  topProducts: Array<{ name: string; units: number; revenue: number }>;
  topClients: Array<{ name: string; amount: number }>;
  operations: { approved: number; rejected: number; pending: number; preparedDocs: number };
  highlights: string[];
  tomorrow: string[];
  preparedDocs: OperatorArtifact[];
}

export function useAiOperator() {
  const [data, setData] = useState<OperatorSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const snapshot = await apiFetch<OperatorSnapshot>('/ai/operator');
      setData(snapshot);
      setError(null);
      return snapshot;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the AI operator.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const act = useCallback(async (id: string, action: 'approve' | 'reject') => {
    setBusyId(id);
    try {
      const result = await apiFetch<{ ok: boolean; snapshot: OperatorSnapshot }>(
        `/ai/operator/actions/${id}/${action}`,
        { method: 'POST' },
      );
      setData(result.snapshot);
      setError(null);
      return result;
    } finally {
      setBusyId(null);
    }
  }, []);

  return { data, loading, error, busyId, refresh, approve: (id: string) => act(id, 'approve'), reject: (id: string) => act(id, 'reject') };
}

export async function fetchDayReport(date?: string): Promise<DayReport> {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return apiFetch<DayReport>(`/ai/operator/report${query}`);
}
