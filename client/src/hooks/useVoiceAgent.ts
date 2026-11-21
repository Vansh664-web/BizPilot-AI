import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';

export type VoiceLanguageMode = 'auto' | 'hi' | 'en';
export type VoiceStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

export interface VoiceExecutedAction {
  type: string;
  label: string;
  status: 'ok' | 'error' | 'pending_confirmation';
  data?: unknown;
}

export interface VoiceUiCommand {
  type: string;
  payload?: Record<string, unknown>;
}

export interface VoiceAgentResponse {
  spoken_response: string;
  display_markdown: string;
  language: 'hi' | 'en' | 'hinglish';
  executed_actions: VoiceExecutedAction[];
  ui_commands: VoiceUiCommand[];
  transcript?: string;
}

interface UseVoiceAgentOptions {
  onResponse?: (response: VoiceAgentResponse) => void;
  onError?: (message: string) => void;
}

interface SpeechRecognitionAlternativeLike { transcript: string; confidence: number }
interface SpeechRecognitionResultLike { isFinal: boolean; 0: SpeechRecognitionAlternativeLike; length: number }
interface SpeechRecognitionEventLike { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> }

function getRecognitionCtor(): any {
  if (typeof window === 'undefined') return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

function pickVoice(lang: 'hi' | 'en' | 'hinglish') {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  const wantHindi = lang === 'hi' || lang === 'hinglish';
  const preferredLangs = wantHindi ? ['hi-IN', 'hi_IN', 'en-IN', 'en_IN'] : ['en-IN', 'en_IN', 'en-US', 'hi-IN'];
  for (const l of preferredLangs) {
    const v = voices.find((voice) => voice.lang?.toLowerCase() === l.toLowerCase());
    if (v) return v;
  }
  return voices.find((v) => v.lang?.toLowerCase().startsWith(wantHindi ? 'hi' : 'en')) || voices[0] || null;
}

export function useVoiceAgent(options: UseVoiceAgentOptions = {}) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [languageMode, setLanguageMode] = useState<VoiceLanguageMode>('auto');
  const [continuous, setContinuous] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastTranscript, setLastTranscript] = useState('');
  const [lastResponse, setLastResponse] = useState<VoiceAgentResponse | null>(null);
  const [isSupported, setIsSupported] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const recognitionRef = useRef<any>(null);
  const continuousRef = useRef(continuous);
  const mutedRef = useRef(isMuted);
  const statusRef = useRef(status);
  const languageModeRef = useRef(languageMode);
  const rateRef = useRef(speechRate);
  const historyRef = useRef<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const optionsRef = useRef(options);

  useEffect(() => { continuousRef.current = continuous; }, [continuous]);
  useEffect(() => { mutedRef.current = isMuted; }, [isMuted]);
  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { languageModeRef.current = languageMode; }, [languageMode]);
  useEffect(() => { rateRef.current = speechRate; }, [speechRate]);
  useEffect(() => { optionsRef.current = options; }, [options]);

  useEffect(() => {
    setIsSupported(Boolean(getRecognitionCtor()));
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  }, []);

  const speak = useCallback((text: string, lang: 'hi' | 'en' | 'hinglish') => {
    if (typeof window === 'undefined' || !window.speechSynthesis || mutedRef.current || !text.trim()) {
      if (continuousRef.current) setTimeout(() => startListening(), 250);
      else setStatus('idle');
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(lang);
    if (voice) utt.voice = voice;
    utt.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    utt.rate = rateRef.current;
    utt.onstart = () => setStatus('speaking');
    utt.onend = () => {
      if (continuousRef.current && !mutedRef.current) startListening();
      else setStatus('idle');
    };
    utt.onerror = () => {
      if (continuousRef.current && !mutedRef.current) startListening();
      else setStatus('idle');
    };
    window.speechSynthesis.speak(utt);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    if (statusRef.current === 'speaking') setStatus('idle');
  }, []);

  const submitTranscript = useCallback(async (text: string) => {
    const transcript = text.trim();
    if (!transcript) return;
    setLastTranscript(transcript);
    setInterimTranscript('');
    setStatus('thinking');
    try {
      const res = await apiFetch<VoiceAgentResponse>('/ai/voice-command', {
        method: 'POST',
        body: JSON.stringify({
          transcript,
          languageMode: languageModeRef.current,
          history: historyRef.current.slice(-10),
        }),
      });
      historyRef.current = [...historyRef.current, { role: 'user' as const, content: transcript }, { role: 'assistant' as const, content: res.spoken_response }].slice(-20);
      setLastResponse(res);
      optionsRef.current.onResponse?.(res);
      speak(res.spoken_response, res.language);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Voice command failed.';
      setStatus('error');
      optionsRef.current.onError?.(message);
      if (continuousRef.current) setTimeout(() => startListening(), 900);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speak]);

  const startListening = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setStatus('error');
      optionsRef.current.onError?.('Speech recognition is not supported in this browser. Use Chrome or Edge.');
      return;
    }
    try { recognitionRef.current?.stop?.(); } catch { /* ignore */ }
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    const recognition = new Ctor();
    recognitionRef.current = recognition;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    const lang = languageModeRef.current;
    recognition.lang = lang === 'hi' ? 'hi-IN' : lang === 'en' ? 'en-IN' : 'en-IN';
    recognition.onstart = () => { setStatus('listening'); setInterimTranscript(''); };
    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        const t = r[0]?.transcript || '';
        if (r.isFinal) finalText += t;
        else interim += t;
      }
      if (interim) setInterimTranscript(interim);
      if (finalText.trim()) {
        setInterimTranscript('');
        try { recognition.stop(); } catch { /* ignore */ }
        void submitTranscript(finalText);
      }
    };
    recognition.onerror = (e: any) => {
      if (e?.error === 'no-speech' || e?.error === 'aborted') {
        if (continuousRef.current) setTimeout(() => startListening(), 300);
        else setStatus('idle');
        return;
      }
      setStatus('error');
      optionsRef.current.onError?.(`Speech recognition error: ${e?.error || 'unknown'}`);
    };
    recognition.onend = () => {
      if (statusRef.current === 'listening' && continuousRef.current) setTimeout(() => startListening(), 300);
      else if (statusRef.current === 'listening') setStatus('idle');
    };
    recognition.start();
  }, [submitTranscript]);

  const stopListening = useCallback(() => {
    continuousRef.current = false;
    setContinuous(false);
    try { recognitionRef.current?.stop?.(); } catch { /* ignore */ }
    if (statusRef.current === 'listening') setStatus('idle');
  }, []);

  const toggleListening = useCallback(() => {
    if (statusRef.current === 'listening') {
      try { recognitionRef.current?.stop?.(); } catch { /* ignore */ }
      setStatus('idle');
      return;
    }
    if (statusRef.current === 'speaking') stopSpeaking();
    startListening();
  }, [startListening, stopSpeaking]);

  const interrupt = useCallback(() => {
    stopSpeaking();
    if (continuousRef.current) startListening();
  }, [startListening, stopSpeaking]);

  return {
    status, languageMode, setLanguageMode, continuous, setContinuous,
    interimTranscript, lastTranscript, lastResponse, isSupported, isMuted, setIsMuted,
    speechRate, setSpeechRate, startListening, stopListening, toggleListening,
    stopSpeaking, interrupt, submitTranscript, speak,
  };
}
