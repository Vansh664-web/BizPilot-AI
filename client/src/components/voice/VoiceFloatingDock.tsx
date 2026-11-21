import { useState } from 'react';
import { Mic, MicOff, Radio, Volume2, VolumeX, X, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useVoiceActions } from './voice-context';
import { VoiceWaveform } from './VoiceWaveform';

const langLabels = { auto: 'Auto', hi: 'हिंदी', en: 'EN' } as const;

export function VoiceFloatingDock() {
  const v = useVoiceActions();
  // On phones the expanded dock would cover the dashboard, so start collapsed
  // and let the user open it from the small mic button.
  const [open, setOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 768,
  );
  const active = v.status === 'listening' || v.status === 'speaking';
  const mode = v.status === 'listening' ? 'listening' : v.status === 'speaking' ? 'speaking' : 'idle';

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-[70] grid size-14 place-items-center rounded-full border border-emerald-500/40 bg-[#14161A] text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.25)] hover:scale-105 transition-transform"
        aria-label="Open BizPilot Voice Command"
      >
        <Mic className="size-5" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-3 z-[70] w-[min(340px,calc(100vw-1.5rem))] rounded-2xl border border-emerald-500/30 bg-[#14161A] text-white shadow-[0_0_40px_rgba(16,185,129,0.18)] backdrop-blur sm:bottom-5 sm:right-5">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`size-2.5 rounded-full ${active ? 'bg-emerald-400 animate-pulse' : 'bg-white/30'}`} />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-400">BizPilot Live</p>
            <p className="text-[11px] text-white/60 truncate">{v.status === 'listening' ? 'Listening...' : v.status === 'speaking' ? 'Speaking...' : v.status === 'thinking' ? 'Thinking...' : 'Voice Command Center'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setOpen(false)} className="rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Collapse"><ChevronDown className="size-4" /></button>
        </div>
      </div>

      <div className="px-3 pt-3">
        <VoiceWaveform active={active} mode={mode} />
      </div>

      <div className="px-3 py-2 flex flex-wrap gap-1.5">
        {(['auto', 'hi', 'en'] as const).map((m) => (
          <button key={m} onClick={() => v.setLanguageMode(m)} className={`rounded-full px-2.5 py-1 text-[10px] font-medium border ${v.languageMode === m ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300' : 'border-white/10 text-white/60 hover:text-white'}`}>
            {langLabels[m]}
          </button>
        ))}
        <button onClick={() => v.setContinuous(!v.continuous)} className={`ml-auto rounded-full px-2.5 py-1 text-[10px] font-medium border ${v.continuous ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300' : 'border-white/10 text-white/60'}`}>
          <Radio className="inline size-3 mr-1" />2-Way {v.continuous ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="px-3 pb-2 min-h-[44px] text-[11px] text-white/70">
        {v.interimTranscript ? <p className="text-emerald-300">“{v.interimTranscript}”</p> : v.lastResponse ? <p className="line-clamp-2">{v.lastResponse.spoken_response}</p> : <p className="text-white/40">Say “Sharma Traders ka pending balance kitna hai?”</p>}
      </div>

      <div className="flex items-center gap-2 border-t border-white/10 px-3 py-3">
        <Button onClick={v.toggleListening} className={`flex-1 rounded-full ${v.status === 'listening' ? 'bg-red-500 hover:bg-red-400 text-white' : 'bg-emerald-500 hover:bg-emerald-400 text-black'}`}>
          {v.status === 'listening' ? <><MicOff className="size-4" /> Stop</> : <><Mic className="size-4" /> Talk</>}
        </Button>
        <Button variant="outline" size="icon" className="rounded-full border-white/15 bg-transparent text-white hover:bg-white/10" onClick={() => v.setIsMuted(!v.isMuted)} aria-label="Mute">
          {v.isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </Button>
        {v.status === 'speaking' && (
          <Button variant="outline" size="icon" className="rounded-full border-white/15 bg-transparent text-white hover:bg-white/10" onClick={v.interrupt} aria-label="Interrupt">
            <X className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
