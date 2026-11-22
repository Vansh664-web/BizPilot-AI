import { createContext, useContext } from 'react';
import type { VoiceAgentResponse, VoiceExecutedAction, VoiceLanguageMode, VoiceStatus } from '@/hooks/useVoiceAgent';

export interface VoiceActionLogEntry {
  id: string;
  at: string;
  transcript: string;
  response: string;
  language: VoiceAgentResponse['language'];
  actions: VoiceExecutedAction[];
}

export interface VoiceActionContextValue {
  status: VoiceStatus;
  languageMode: VoiceLanguageMode;
  setLanguageMode: (m: VoiceLanguageMode) => void;
  continuous: boolean;
  setContinuous: (v: boolean) => void;
  interimTranscript: string;
  lastTranscript: string;
  lastResponse: VoiceAgentResponse | null;
  isSupported: boolean;
  isMuted: boolean;
  setIsMuted: (v: boolean) => void;
  speechRate: number;
  setSpeechRate: (v: number) => void;
  actionLog: VoiceActionLogEntry[];
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  interrupt: () => void;
  submitTranscript: (text: string) => Promise<void>;
  confirmPending: (token: string, approve: boolean) => Promise<void>;
  refreshTick: number;
}

export const VoiceActionContext = createContext<VoiceActionContextValue | null>(null);

export function useVoiceActions() {
  const ctx = useContext(VoiceActionContext);
  if (!ctx) throw new Error('useVoiceActions must be used within VoiceActionProvider');
  return ctx;
}
