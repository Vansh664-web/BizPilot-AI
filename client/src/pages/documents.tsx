import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Trash2, UploadCloud } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';
import { apiFetch } from '@/lib/api';

interface DocumentRow {
  id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  status: string;
  created_at: string;
  chunks?: Array<{ id: string; chunk_index: number; content: string }>;
  extracted_text?: string;
}

const ACCEPTED = 'text/plain,text/csv,application/json,image/*,application/pdf';
const MAX_BYTES = 10 * 1024 * 1024;

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}

export function DocumentsPage() {
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [detail, setDetail] = useState<DocumentRow | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: DocumentRow[] }>('/documents');
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const upload = async (file: File) => {
    if (file.size > MAX_BYTES) {
      toast.error('File is too large', { description: 'Maximum size is 10 MB.' });
      return;
    }
    setUploading(true);
    try {
      const contentBase64 = await toBase64(file);
      const res = await apiFetch<{ data: DocumentRow & { chunks: number; indexed: number } }>('/documents', {
        method: 'POST',
        body: JSON.stringify({ name: file.name, mimeType: file.type || 'text/plain', contentBase64 }),
      });
      toast.success('Document indexed', { description: `${res.data.name} · ${res.data.indexed} chunk(s) searchable` });
      await load();
    } catch (err) {
      toast.error('Upload failed', { description: err instanceof Error ? err.message : 'Please try again.' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const remove = async (id: string) => {
    try {
      await apiFetch('/documents/' + id, { method: 'DELETE' });
      toast.success('Document removed');
      setDetail(null);
      await load();
    } catch (err) {
      toast.error('Could not remove document', { description: err instanceof Error ? err.message : '' });
    }
  };

  const openDetail = async (id: string) => {
    try {
      const res = await apiFetch<{ data: DocumentRow }>(`/documents/${id}`);
      setDetail(res.data);
    } catch {
      toast.error('Could not open document');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document Intelligence"
        description="Upload price lists, contracts or reports. BizPilot extracts the text and makes it searchable by your AI assistant."
      />

      <Card
        className="exec-card cursor-pointer border-dashed transition-colors hover:border-primary/50"
        onClick={() => fileRef.current?.click()}
      >
        <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary-2">
            <UploadCloud className="size-6" />
          </span>
          <p className="text-[13px] font-semibold">{uploading ? 'Reading and indexing…' : 'Click to upload a document'}</p>
          <p className="text-[11px] text-muted-foreground">Text, CSV, JSON, images or PDF · up to 10 MB</p>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED}
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }}
          />
        </CardContent>
      </Card>

      <Card className="exec-card">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle className="text-[14px]">Indexed documents</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading && <p className="p-6 text-center text-[12px] text-muted-foreground">Loading…</p>}
          {!loading && !rows.length && (
            <p className="p-8 text-center text-[12px] text-muted-foreground">No documents yet. Upload one to make it searchable.</p>
          )}
          <div className="divide-y divide-border">
            {rows.map((row) => (
              <div key={row.id} className="flex items-center gap-3 px-4 py-3">
                <span className="grid size-9 place-items-center rounded-lg bg-muted text-muted-foreground"><FileText className="size-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold">{row.name}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {new Date(row.created_at).toLocaleDateString('en-IN')} · {(row.size_bytes / 1024).toFixed(1)} KB
                  </p>
                </div>
                <Badge variant={row.status === 'ready' ? 'success' : 'danger'} className="text-[9px]">{row.status}</Badge>
                <Button variant="ghost" size="sm" className="text-[11px]" onClick={() => void openDetail(row.id)}>View</Button>
                <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => void remove(row.id)} aria-label={`Delete ${row.name}`}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => { if (!open) setDetail(null); }}>
        <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.name}</DialogTitle>
            <DialogDescription>{detail?.mime_type} · {detail?.chunks?.length ?? 0} chunks</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {(detail?.chunks ?? []).map((chunk) => (
              <div key={chunk.id} className="rounded-lg border border-border bg-muted/30 p-3 text-[11.5px] leading-relaxed whitespace-pre-wrap">
                {chunk.content}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
