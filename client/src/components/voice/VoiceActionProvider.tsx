import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from '@/components/ui/sonner';
import { useTheme } from '@/hooks/use-theme';
import { useVoiceAgent, type VoiceAgentResponse } from '@/hooks/useVoiceAgent';
import { VoiceActionContext, type VoiceActionContextValue, type VoiceActionLogEntry } from './voice-context';
import { VoiceFloatingDock } from './VoiceFloatingDock';
import { VoiceReminderModal } from './VoiceReminderModal';

interface ReminderDraft {
  clientId?: string;
  clientName: string;
  phone?: string | null;
  amount: number;
  messageHi: string;
  messageEn: string;
}

function buildPath(route: string, filters?: Record<string, unknown>) {
  const params = new URLSearchParams();
  if (filters) {
    for (const [k, v] of Object.entries(filters)) {
      if (v === undefined || v === null || v === '') continue;
      params.set(k, String(v));
    }
  }
  const qs = params.toString();
  return qs ? `${route}?${qs}` : route;
}

export function VoiceActionProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, setTheme } = useTheme();
  const [actionLog, setActionLog] = useState<VoiceActionLogEntry[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [reminder, setReminder] = useState<ReminderDraft | null>(null);
  const lastHandledRef = useRef<string>('');

  const handleResponse = useCallback((res: VoiceAgentResponse) => {
    const key = `${res.transcript}|${res.spoken_response}|${res.executed_actions.length}`;
    if (lastHandledRef.current === key) return;
    lastHandledRef.current = key;

    setActionLog((prev) => [{
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      transcript: res.transcript || '',
      response: res.spoken_response,
      language: res.language,
      actions: res.executed_actions,
    }, ...prev].slice(0, 30));

    for (const cmd of res.ui_commands || []) {
      if (cmd.type === 'navigate') {
        const rawRoute = String(cmd.payload?.route || '/app/dashboard');
        const route = rawRoute === '/app/expenses' ? '/app/finance' : rawRoute;
        const filters = (cmd.payload?.filters as Record<string, unknown>) || {};
        navigate(buildPath(route, filters));
      } else if (cmd.type === 'invalidate') {
        setRefreshTick((t) => t + 1);
        window.dispatchEvent(new CustomEvent('bizpilot:invalidate', { detail: cmd.payload }));
      } else if (cmd.type === 'draft_reminder') {
        const p = cmd.payload || {};
        setReminder({
          clientId: p.clientId ? String(p.clientId) : undefined,
          clientName: String(p.clientName || 'Client'),
          phone: p.phone ? String(p.phone) : null,
          amount: Number(p.amount || 0),
          messageHi: String(p.messageHi || ''),
          messageEn: String(p.messageEn || ''),
        });
      } else if (cmd.type === 'toggle_theme') {
        setTheme(theme === 'dark' ? 'light' : 'dark');
      } else if (cmd.type === 'export_report') {
        window.dispatchEvent(new CustomEvent('bizpilot:export-report', { detail: cmd.payload }));
        toast.info('Report export requested', { description: 'Use dashboard/report export controls if download does not start automatically.' });
      } else if (cmd.type === 'simulate') {
        navigate('/app/ai-assistant?tab=what-if');
      } else if (cmd.type === 'confirmation_required') {
        const token = cmd.payload?.token ? String(cmd.payload.token) : null;
        toast.warning('Confirmation required', {
          description: String(cmd.payload?.message || res.spoken_response),
          duration: 30_000,
          ...(token ? {
            action: {
              label: 'Approve',
              onClick: () => { void confirmRef.current(token, true); },
            },
            cancel: {
              label: 'Cancel',
              onClick: () => { void confirmRef.current(token, false); },
            },
          } : {}),
        });
      }
    }

    for (const action of res.executed_actions || []) {
      if (action.status === 'ok') toast.success(action.label);
      if (action.status === 'error') toast.error(action.label);
    }
  }, [navigate, setTheme, theme]);

  const handleError = useCallback((message: string) => {
    if (message.toLowerCase().includes('switching to secure gemini audio recording')) {
      toast.info('Switching to Gemini audio mode', { description: message });
      return;
    }
    toast.error('Voice command failed', { description: message });
  }, []);

  const voice = useVoiceAgent({ onResponse: handleResponse, onError: handleError });
  const confirmRef = useRef(voice.confirmPending);
  confirmRef.current = voice.confirmPending;
  useEffect(() => { void location.pathname; }, [location.pathname]);

  const value = useMemo<VoiceActionContextValue>(() => ({
    status: voice.status,
    languageMode: voice.languageMode,
    setLanguageMode: voice.setLanguageMode,
    continuous: voice.continuous,
    setContinuous: voice.setContinuous,
    interimTranscript: voice.interimTranscript,
    lastTranscript: voice.lastTranscript,
    lastResponse: voice.lastResponse,
    isSupported: voice.isSupported,
    isMuted: voice.isMuted,
    setIsMuted: voice.setIsMuted,
    speechRate: voice.speechRate,
    setSpeechRate: voice.setSpeechRate,
    actionLog,
    startListening: voice.startListening,
    stopListening: voice.stopListening,
    toggleListening: voice.toggleListening,
    interrupt: voice.interrupt,
    submitTranscript: voice.submitTranscript,
    confirmPending: voice.confirmPending,
    refreshTick,
  }), [voice, actionLog, refreshTick]);

  return (
    <VoiceActionContext.Provider value={value}>
      {children}
      <VoiceFloatingDock />
      <VoiceReminderModal draft={reminder} onClose={() => setReminder(null)} />
    </VoiceActionContext.Provider>
  );
}

export { useVoiceActions } from './voice-context';
