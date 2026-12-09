import { useState } from 'react';
import { toast } from '@/components/ui/sonner';

export interface ImportRow {
  product_name?: string;
  category?: string;
  hsn_code?: string;
  unit?: string;
  purchase_price?: number;
  selling_price?: number;
  gst_rate?: number;
  min_stock_alert?: number;
  qty?: number;
  rate?: number;
  description?: string;
}

export interface ImportCustomerRow {
  name: string;
  company_name?: string;
  category?: string;
  phone?: string;
  whatsapp?: string;
  gstin?: string;
  credit_limit?: number;
  payment_terms?: string;
  billing_address?: string;
}

/** Show a preview dialog for imported data before committing */
export function useImportPreview(rows: Record<string, unknown>[]) {
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);

  // Extract unique column headers from first row
  if (rows.length > 0) {
    const firstRow = rows[0];
    const headers = [...new Set(Object.keys(firstRow).filter(k => k && String(k).trim()))]
      .sort((a, b) => a.localeCompare(b));
    setRawHeaders(headers);
  }

  const confirmImport = async () => {
    setImporting(true);
    try {
      // TODO: Call API to import
      // await apiFetch<{ success: boolean }>('/import', { method: 'POST', body: { ... } });
      setImporting(false);
      toast.success('Import completed successfully');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Import failed';
      toast.error('Import failed', { description: msg });
    } finally {
      setImporting(false);
    }
  };

  return { rawHeaders, mapping, setMapping, importing, confirmImport };
}
