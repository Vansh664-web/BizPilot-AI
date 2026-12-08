import { Mic, MicOff, Volume2, VolumeX, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useVoiceActions } from './voice-context';
import { VoiceWaveform } from './VoiceWaveform';

const langLabels: Record<string, string> = { auto: 'Auto (Hinglish)', hi: 'हिंदी (Hindi)', en: 'English' };

export function VoiceCommandCenterCard() {
  const v = useVoiceActions();
  const listening = v.status === 'listening';
  const active = v.status === 'speaking' || listening;
  const mode = v.status === 'speaking' ? 'speaking' : listening ? 'listening' : 'idle';

  return (
    <Card className="overflow-hidden border-accent-rose/25 bg-card text-foreground shadow-[0_0_40px_rgba(255,30,110,0.10)]">
      <CardHeader className="border-b border-border pb-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-rose-hover">BizPilot Voice Copilot</p>
            <CardTitle className="mt-1 text-lg text-foreground">Voice Command Center</CardTitle>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {v.isSupported
                ? 'Tap the mic and speak in Hindi, English or Hinglish. Replies are spoken aloud.'
                : 'Microphone is not supported in this browser. Text/chat commands still work.'}
            </p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${active ? 'bg-success/15 text-success' : v.status === 'error' ? 'bg-destructive/15 text-destructive' : 'bg-surface-input text-muted-foreground'}`}>
            {listening ? 'Listening...' : v.status === 'speaking' ? 'Speaking...' : v.status === 'thinking' ? 'Thinking...' : v.status === 'error' ? 'Error' : 'Ready'}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        <div className={`rounded-xl border p-3 ${active ? 'border-accent-rose/50 shadow-[0_0_24px_rgba(255,30,110,0.18)]' : 'border-border'} bg-background/40`}>
          <VoiceWaveform active={active} mode={mode} />
          <p className="mt-2 min-h-[20px] text-[12px] text-foreground/80">
            {v.interimTranscript
              ? <span className="text-foreground">“{v.interimTranscript}”</span>
              : v.lastTranscript
                ? <span className="text-muted-foreground">Last: “{v.lastTranscript}”</span>
                : 'Microphone is off. Tap Speak, or use text/chat to send commands.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['auto', 'hi', 'en'] as const).map((m) => (
            <button
              key={m}
              onClick={() => v.setLanguageMode(m)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                v.languageMode === m
                  ? 'border-primary-2/50 bg-primary/15 text-primary-2'
                  : 'border-border text-muted-foreground hover:bg-surface-hover hover:text-foreground'
              }`}
            >
              {langLabels[m]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={listening ? 'destructive' : 'default'}
            className="rounded-full"
            onClick={v.toggleListening}
            disabled={!v.isSupported}
            title={v.isSupported ? (listening ? 'Stop listening' : 'Speak a command') : 'Microphone is not supported in this browser'}
          >
            {listening ? <><MicOff className="size-4" /> Stop listening</> : <><Mic className="size-4" /> Speak</>}
          </Button>
          <Button variant="outline" size="icon" className="rounded-full" onClick={() => v.setIsMuted(!v.isMuted)} aria-label={v.isMuted ? 'Unmute' : 'Mute'}>
            {v.isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </Button>
          {v.status === 'speaking' && (
            <Button variant="outline" className="rounded-full" onClick={v.interrupt}>
              <Square className="size-4" /> Interrupt
            </Button>
          )}
          <select
            value={v.speechRate}
            onChange={(e) => v.setSpeechRate(Number(e.target.value))}
            className="ml-auto rounded-full border border-border bg-surface-input px-3 py-2 text-[11px] text-foreground"
          >
            <option value={1}>1.0x</option>
            <option value={1.2}>1.2x</option>
          </select>
        </div>

        <div className="rounded-xl border border-border bg-background/40 p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Live Transcript & Action Log</p>
          <div className="max-h-56 space-y-2 overflow-auto pr-1">
            {v.actionLog.length === 0 && <p className="text-[12px] text-muted-foreground/70">No voice commands yet.</p>}
            {v.actionLog.slice(0, 6).map((entry) => (
              <div key={entry.id} className="rounded-lg border border-border bg-surface-input/40 p-2.5">
                <p className="text-[11px] text-muted-foreground/70">{new Date(entry.at).toLocaleTimeString()}</p>
                <p className="text-[12px] text-foreground/90"><span className="text-accent-rose-hover">You:</span> {entry.transcript}</p>
                <p className="mt-1 text-[12px] text-foreground/80"><span className="text-primary-2">BizPilot:</span> {entry.response}</p>
                {entry.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {entry.actions.map((a, i) => (
                      <span
                        key={i}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          a.status === 'ok'
                            ? 'bg-success/15 text-success'
                            : a.status === 'error'
                              ? 'bg-destructive/15 text-destructive'
                              : 'bg-warning/15 text-warning'
                        }`}
                      >
                        {a.status === 'ok' ? '✅' : a.status === 'error' ? '⚠️' : '⏳'} {a.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
