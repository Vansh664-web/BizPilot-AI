import { useState } from 'react';
import { Mic, MicOff, Radio, Volume2, VolumeX, X, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useVoiceActions } from './voice-context';
import { VoiceWaveform } from './VoiceWaveform';

const langLabels = { auto: 'Auto', hi: 'हिंदी', en: 'EN' } as const;

export function VoiceFloatingDock() {
  const v = useVoiceActions();
  // Start collapsed everywhere: the dock is one tap away and never covers data.
  const [open, setOpen] = useState(false);
  const active = v.status === 'listening' || v.status === 'speaking';
  const mode = v.status === 'listening' ? 'listening' : v.status === 'speaking' ? 'speaking' : 'idle';

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-full gradient-primary px-4 py-3 text-white shadow-lg shadow-primary/30 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
        aria-label="Open BizPilot Voice Command"
      >
        <Mic className="size-5" />
        <span className="hidden text-[12px] font-semibold sm:inline">Voice</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-3 z-[70] w-[min(340px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border bg-popover/95 text-foreground shadow-2xl backdrop-blur-xl sm:bottom-5 sm:right-5">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`size-2.5 rounded-full ${active ? 'bg-success animate-pulse' : 'bg-muted-foreground/40'}`} />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">BizPilot Voice</p>
            <p className="truncate text-[11px] text-muted-foreground">{v.status === 'listening' ? 'Listening…' : v.status === 'speaking' ? 'Speaking…' : v.status === 'thinking' ? 'Thinking…' : 'Voice Command Center'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setOpen(false)} className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" aria-label="Collapse"><ChevronDown className="size-4" /></button>
        </div>
      </div>

      <div className="px-3 pt-3">
        <VoiceWaveform active={active} mode={mode} />
      </div>

      <div className="flex flex-wrap gap-1.5 px-3 py-2">
        {(['auto', 'hi', 'en'] as const).map((m) => (
          <button key={m} onClick={() => v.setLanguageMode(m)} className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors ${v.languageMode === m ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}>
            {langLabels[m]}
          </button>
        ))}
        <button onClick={() => v.setContinuous(!v.continuous)} className={`ml-auto rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors ${v.continuous ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}>
          <Radio className="mr-1 inline size-3" />2-Way {v.continuous ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="min-h-[44px] px-3 pb-2 text-[11px] text-muted-foreground">
        {v.interimTranscript ? <p className="text-primary">“{v.interimTranscript}”</p> : v.lastResponse ? <p className="line-clamp-2">{v.lastResponse.spoken_response}</p> : <p className="text-muted-foreground/70">Say “Sharma Traders ka pending balance kitna hai?”</p>}
      </div>

      <div className="flex items-center gap-2 border-t border-border px-3 py-3">
        <Button onClick={v.toggleListening} className={`flex-1 rounded-full ${v.status === 'listening' ? 'bg-destructive text-white hover:bg-destructive/90' : ''}`}>
          {v.status === 'listening' ? <><MicOff className="size-4" /> Stop</> : <><Mic className="size-4" /> Talk</>}
        </Button>
        <Button variant="outline" size="icon" className="rounded-full" onClick={() => v.setIsMuted(!v.isMuted)} aria-label="Mute">
          {v.isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </Button>
        {v.status === 'speaking' && (
          <Button variant="outline" size="icon" className="rounded-full" onClick={v.interrupt} aria-label="Interrupt">
            <X className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
