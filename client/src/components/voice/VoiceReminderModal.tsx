import { Copy, MessageCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ReminderDraft {
  clientId?: string;
  clientName: string;
  phone?: string | null;
  amount: number;
  messageHi: string;
  messageEn: string;
}

export function VoiceReminderModal({ draft, onClose }: { draft: ReminderDraft | null; onClose: () => void }) {
  if (!draft) return null;
  const text = draft.messageHi || draft.messageEn;
  const whatsappUrl = `https://wa.me/${String(draft.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-emerald-500/30 bg-[#14161A] p-5 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-400">WhatsApp Reminder Draft</p>
            <h3 className="mt-1 text-lg font-semibold">{draft.clientName}</h3>
            <p className="text-sm text-white/60">Pending: ₹{draft.amount.toLocaleString('en-IN')}</p>
          </div>
          <button onClick={onClose} className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Close"><X className="size-4" /></button>
        </div>
        <div className="mt-4 space-y-3">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-white/50">Hindi / Hinglish</p>
            <textarea readOnly value={draft.messageHi} className="h-24 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white/90" />
          </div>
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-white/50">English</p>
            <textarea readOnly value={draft.messageEn} className="h-24 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white/90" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 justify-end">
          <Button variant="outline" className="border-white/15 bg-transparent text-white hover:bg-white/10" onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
            } catch {
              const ta = document.createElement('textarea');
              ta.value = text;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.focus();
              ta.select();
              document.execCommand('copy');
              document.body.removeChild(ta);
            }
          }}>
            <Copy className="size-4" /> Copy
          </Button>
          <Button className="bg-emerald-500 text-black hover:bg-emerald-400" onClick={() => window.open(whatsappUrl, '_blank', 'noopener,noreferrer')}>
            <MessageCircle className="size-4" /> Open WhatsApp
          </Button>
        </div>
      </div>
    </div>
  );
}
