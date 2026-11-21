import { Mic, MicOff, Radio, Volume2, VolumeX, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useVoiceActions } from './voice-context';
import { VoiceWaveform } from './VoiceWaveform';

const langLabels: Record<string, string> = { auto: 'Auto (Hinglish)', hi: 'हिंदी (Hindi)', en: 'English' };

export function VoiceCommandCenterCard() {
  const v = useVoiceActions();
  const active = v.status === 'listening' || v.status === 'speaking';
  const mode = v.status === 'listening' ? 'listening' : v.status === 'speaking' ? 'speaking' : 'idle';

  return (
    <Card className="overflow-hidden border-emerald-500/30 bg-[#14161A] text-white shadow-[0_0_40px_rgba(16,185,129,0.12)]">
      <CardHeader className="pb-3 border-b border-white/10">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-400">BizPilot 2-Way Voice Copilot</p>
            <CardTitle className="mt-1 text-lg text-white">Live Voice Command Center</CardTitle>
            <p className="mt-1 text-[12px] text-white/55">Control dashboard, data, and actions by voice in Hindi, English, or Hinglish.</p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-white/60'}`}>
            {v.status === 'listening' ? 'Listening...' : v.status === 'speaking' ? 'Speaking...' : v.status === 'thinking' ? 'Thinking...' : 'Ready'}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        <div className={`rounded-xl border p-3 ${active ? 'border-emerald-400/50 shadow-[0_0_24px_rgba(16,185,129,0.2)]' : 'border-white/10'} bg-black/20`}>
          <VoiceWaveform active={active} mode={mode} />
          <p className="mt-2 text-[12px] text-white/70 min-h-[20px]">
            {v.interimTranscript ? <span className="text-emerald-300">“{v.interimTranscript}”</span> : v.lastTranscript ? <span className="text-white/60">You: “{v.lastTranscript}”</span> : 'Tap mic and speak a command...'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['auto', 'hi', 'en'] as const).map((m) => (
            <button key={m} onClick={() => v.setLanguageMode(m)} className={`rounded-full px-3 py-1.5 text-[11px] font-medium border transition-colors ${v.languageMode === m ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300' : 'border-white/10 text-white/65 hover:text-white hover:bg-white/5'}`}>
              {langLabels[m]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={v.toggleListening} className={`rounded-full ${v.status === 'listening' ? 'bg-red-500 hover:bg-red-400 text-white' : 'bg-emerald-500 hover:bg-emerald-400 text-black font-semibold'}`}>
            {v.status === 'listening' ? <><MicOff className="size-4" /> Stop Listening</> : <><Mic className="size-4" /> Start Voice</>}
          </Button>
          <Button variant="outline" className="rounded-full border-white/15 bg-transparent text-white hover:bg-white/10" onClick={() => v.setContinuous(!v.continuous)}>
            <Radio className="size-4" /> Continuous 2-Way: {v.continuous ? 'ON' : 'OFF'}
          </Button>
          <Button variant="outline" size="icon" className="rounded-full border-white/15 bg-transparent text-white hover:bg-white/10" onClick={() => v.setIsMuted(!v.isMuted)} aria-label={v.isMuted ? 'Unmute' : 'Mute'}>
            {v.isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </Button>
          {v.status === 'speaking' && (
            <Button variant="outline" className="rounded-full border-white/15 bg-transparent text-white hover:bg-white/10" onClick={v.interrupt}>
              <Square className="size-4" /> Interrupt
            </Button>
          )}
          <select value={v.speechRate} onChange={(e) => v.setSpeechRate(Number(e.target.value))} className="ml-auto rounded-full border border-white/15 bg-black/20 px-3 py-2 text-[11px] text-white">
            <option value={1}>1.0x</option>
            <option value={1.2}>1.2x</option>
          </select>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-white/45 mb-2">Live Transcript & Action Log</p>
          <div className="space-y-2 max-h-56 overflow-auto pr-1">
            {v.actionLog.length === 0 && <p className="text-[12px] text-white/40">No voice commands yet.</p>}
            {v.actionLog.slice(0, 6).map((entry) => (
              <div key={entry.id} className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <p className="text-[11px] text-white/45">{new Date(entry.at).toLocaleTimeString()}</p>
                <p className="text-[12px] text-white/85"><span className="text-emerald-300">You:</span> {entry.transcript}</p>
                <p className="text-[12px] text-white/75 mt-1"><span className="text-sky-300">BizPilot:</span> {entry.response}</p>
                {entry.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {entry.actions.map((a, i) => (
                      <span key={i} className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${a.status === 'ok' ? 'bg-emerald-500/15 text-emerald-300' : a.status === 'error' ? 'bg-red-500/15 text-red-300' : 'bg-amber-500/15 text-amber-300'}`}>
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
