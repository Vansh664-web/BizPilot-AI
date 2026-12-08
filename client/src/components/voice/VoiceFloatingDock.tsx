import { useState } from 'react';
import { Check, Mic, MicOff, Radio, Volume2, VolumeX, X, ChevronDown, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useVoiceActions } from './voice-context';
import { VoiceWaveform } from './VoiceWaveform';

const langLabels = { auto: 'Auto', hi: 'हिंदी', en: 'EN' } as const;

export function VoiceFloatingDock() {
  const v = useVoiceActions();
  const [open, setOpen] = useState(false);
  const listening = v.status === 'listening';
  const active = v.status === 'speaking' || listening;
  const mode = v.status === 'speaking' ? 'speaking' : listening ? 'listening' : 'idle';

  const pending = v.lastResponse?.ui_commands.find((cmd) => cmd.type === 'confirmation_required');
  const pendingToken = typeof pending?.payload?.token === 'string' ? pending.payload.token : null;
  const actions = v.lastResponse?.executed_actions ?? [];
  const details = v.lastResponse?.display_markdown?.trim();

  const statusLabel =
    listening ? 'Listening…'
      : v.status === 'thinking' ? 'Working on it…'
        : v.status === 'speaking' ? 'Speaking…'
          : v.status === 'error' ? 'Something went wrong'
            : 'Tap the mic to speak';

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-full gradient-primary px-4 py-3 text-white shadow-lg shadow-primary/30 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
        aria-label="Open BizPilot Voice"
      >
        <MessageCircle className="size-5" />
        <span className="hidden text-[12px] font-semibold sm:inline">Voice</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-3 z-[70] flex max-h-[calc(100dvh-2rem)] w-[min(390px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-popover/95 text-foreground shadow-2xl backdrop-blur-xl sm:bottom-5 sm:right-5">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`size-2.5 rounded-full ${active ? 'bg-success animate-pulse' : 'bg-muted-foreground/40'}`} />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary-2">BizPilot Voice</p>
            <p className="truncate text-[11px] text-muted-foreground">{statusLabel}</p>
          </div>
        </div>
        <button onClick={() => setOpen(false)} className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" aria-label="Collapse"><ChevronDown className="size-4" /></button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-3 pt-3">
          <VoiceWaveform active={active} mode={mode} />
        </div>

        <div className="flex flex-wrap gap-1.5 px-3 py-2">
          {(['auto', 'hi', 'en'] as const).map((m) => (
            <button key={m} onClick={() => v.setLanguageMode(m)} className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors ${v.languageMode === m ? 'border-primary/40 bg-primary/15 text-primary-2' : 'border-border text-muted-foreground hover:text-foreground'}`}>
              {langLabels[m]}
            </button>
          ))}
          <button onClick={() => v.setContinuous(!v.continuous)} className={`ml-auto rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors ${v.continuous ? 'border-primary/40 bg-primary/15 text-primary-2' : 'border-border text-muted-foreground hover:text-foreground'}`}>
            <Radio className="mr-1 inline size-3" />2-Way {v.continuous ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="px-3 pb-3">
          {v.interimTranscript ? (
            <p className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-2 text-[11px] text-foreground">“{v.interimTranscript}”</p>
          ) : v.lastResponse ? (
            <div className="rounded-xl border border-border bg-background/50">
              {v.lastTranscript && (
                <p className="border-b border-border px-2.5 py-1.5 text-[10.5px] text-muted-foreground">You: “{v.lastTranscript}”</p>
              )}
              <div className="max-h-48 overflow-y-auto px-2.5 py-2">
                <p className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-foreground/90">
                  {details || v.lastResponse.spoken_response}
                </p>
              </div>

              {actions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-border px-2.5 py-2">
                  {actions.map((action, i) => (
                    <span
                      key={`${action.type}-${i}`}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        action.status === 'ok'
                          ? 'bg-success/15 text-success'
                          : action.status === 'error'
                            ? 'bg-destructive/15 text-destructive'
                            : 'bg-warning/15 text-warning'
                      }`}
                    >
                      {action.label}
                    </span>
                  ))}
                </div>
              )}

              {pendingToken && (
                <div className="border-t border-warning/30 bg-warning/5 px-2.5 py-2">
                  <p className="text-[10.5px] font-medium text-warning">Approval needed before this is saved.</p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" className="rounded-full bg-success text-black hover:bg-success/90" onClick={() => { void v.confirmPending(pendingToken, true); }}>
                      <Check className="size-3.5" /> Approve
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-full" onClick={() => { void v.confirmPending(pendingToken, false); }}>
                      <X className="size-3.5" /> Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : v.lastTranscript ? (
            <p className="text-[11px] text-muted-foreground">You: “{v.lastTranscript}”</p>
          ) : (
            <p className="text-[11px] text-muted-foreground/70">Ask in Hindi, English or Hinglish. Example: “aaj ki sale batao” or “Sharma ji ka payment record karo”.</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-border px-3 py-3">
        <Button
          variant={listening ? 'destructive' : 'default'}
          className="flex-1 rounded-full"
          onClick={v.toggleListening}
          disabled={!v.isSupported}
          title={v.isSupported ? (listening ? 'Stop listening' : 'Speak a command') : 'Microphone is not supported in this browser'}
        >
          {listening ? <><MicOff className="size-4" /> Stop</> : <><Mic className="size-4" /> Speak</>}
        </Button>
        <Button variant="outline" size="icon" className="rounded-full" onClick={() => v.setIsMuted(!v.isMuted)} aria-label={v.isMuted ? 'Unmute replies' : 'Mute replies'}>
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
