import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, apiFetchAudio } from '@/lib/api';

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
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const mediaTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const usingFallbackRef = useRef(false);
  const fallbackPreferredRef = useRef(false);
  const continuousRef = useRef(continuous);
  const mutedRef = useRef(isMuted);
  const statusRef = useRef(status);
  const languageModeRef = useRef(languageMode);
  const rateRef = useRef(speechRate);
  const historyRef = useRef<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const optionsRef = useRef(options);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechIdRef = useRef(0);

  useEffect(() => { continuousRef.current = continuous; }, [continuous]);
  useEffect(() => {
    if (continuous && status === 'idle') {
      if (usingFallbackRef.current) void startMediaRecording();
      else startListening();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuous]);
  useEffect(() => { mutedRef.current = isMuted; }, [isMuted]);
  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { languageModeRef.current = languageMode; }, [languageMode]);
  useEffect(() => { rateRef.current = speechRate; }, [speechRate]);
  useEffect(() => { optionsRef.current = options; }, [options]);

  useEffect(() => {
    const hasSpeechRecognition = Boolean(getRecognitionCtor());
    const hasMediaRecorder = typeof window !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';
    setIsSupported(hasSpeechRecognition || hasMediaRecorder);
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  }, []);

  const unlockSpeech = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.resume();
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      u.rate = 1;
      u.pitch = 1;
      u.onend = () => { try { synth.cancel(); } catch { /* ignore */ } };
      u.onerror = () => { /* ignore */ };
      synth.speak(u);
    } catch { /* ignore */ }
  }, []);

  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audioRef.current = null;
    audio.onended = null;
    audio.onerror = null;
    try { audio.pause(); } catch { /* ignore */ }
    if (audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src);
    audio.removeAttribute('src');
    audio.load();
  }, []);

  const restartListening = useCallback(() => {
    if (continuousRef.current && !mutedRef.current) {
      if (usingFallbackRef.current) void startMediaRecording();
      else startListening();
    } else {
      setStatus('idle');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Browser voice used only when server-side speech is unavailable. */
  const speakWithBrowser = useCallback((text: string, lang: 'hi' | 'en' | 'hinglish') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setStatus('idle');
      return;
    }

    const synth = window.speechSynthesis;
    try { synth.cancel(); } catch { /* ignore */ }
    try { synth.resume(); } catch { /* ignore */ }

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(lang);
    if (voice) utterance.voice = voice;
    utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.rate = rateRef.current;
    utterance.pitch = 1;
    utterance.volume = 1;

    let finished = false;
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (watchdog) clearTimeout(watchdog);
      restartListening();
    };

    utterance.onstart = () => setStatus('speaking');
    utterance.onend = finish;
    utterance.onerror = (e) => {
      console.warn('[voice] speechSynthesis error', e);
      finish();
    };

    setStatus('speaking');
    try {
      synth.speak(utterance);
      setTimeout(() => { try { synth.resume(); } catch { /* ignore */ } }, 250);
      const approxMs = Math.max(4000, Math.min(30000, text.length * 90));
      watchdog = setTimeout(() => {
        console.warn('[voice] speech watchdog fired');
        try { synth.cancel(); } catch { /* ignore */ }
        finish();
      }, approxMs);
    } catch (e) {
      console.warn('[voice] speak failed', e);
      finish();
    }
  }, [restartListening]);

  const speak = useCallback(async (text: string, lang: 'hi' | 'en' | 'hinglish') => {
    const value = text.trim();
    if (mutedRef.current || !value) {
      if (continuousRef.current) setTimeout(restartListening, 250);
      else setStatus('idle');
      return;
    }

    const speechId = ++speechIdRef.current;
    stopAudio();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    setStatus('speaking');

    let finished = false;
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    const finish = () => {
      if (finished || speechId !== speechIdRef.current) return;
      finished = true;
      if (watchdog) clearTimeout(watchdog);
      stopAudio();
      restartListening();
    };

    const fallback = () => {
      if (finished || speechId !== speechIdRef.current) return;
      finished = true;
      if (watchdog) clearTimeout(watchdog);
      stopAudio();
      speakWithBrowser(value, lang);
    };

    try {
      const blob = await apiFetchAudio('/ai/voice-tts', {
        method: 'POST',
        body: JSON.stringify({ text: value, language: lang }),
      });
      // A newer utterance or an interrupt superseded this one while waiting.
      if (speechId !== speechIdRef.current || mutedRef.current) return;

      const audio = new Audio(URL.createObjectURL(blob));
      audioRef.current = audio;
      audio.playbackRate = rateRef.current;
      audio.onended = finish;
      audio.onerror = fallback;

      const approxMs = Math.max(4000, Math.min(45000, value.length * 110));
      watchdog = setTimeout(() => {
        console.warn('[voice] audio watchdog fired');
        finish();
      }, approxMs + 5000);

      await audio.play();
    } catch {
      fallback();
    }
  }, [restartListening, speakWithBrowser, stopAudio]);

  const stopSpeaking = useCallback(() => {
    speechIdRef.current += 1;
    stopAudio();
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    if (statusRef.current === 'speaking') setStatus('idle');
  }, [stopAudio]);

  const cleanupMedia = useCallback(() => {
    if (mediaTimeoutRef.current) {
      clearTimeout(mediaTimeoutRef.current);
      mediaTimeoutRef.current = null;
    }
    try { mediaRecorderRef.current?.stream?.getTracks?.().forEach((t) => t.stop()); } catch { /* ignore */ }
    try { mediaStreamRef.current?.getTracks?.().forEach((t) => t.stop()); } catch { /* ignore */ }
    mediaRecorderRef.current = null;
    mediaStreamRef.current = null;
    mediaChunksRef.current = [];
  }, []);

  const blobToBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read audio'));
    reader.readAsDataURL(blob);
  });

  const submitAudio = useCallback(async (blob: Blob) => {
    setStatus('thinking');
    try {
      const audioBase64 = await blobToBase64(blob);
      const mimeType = blob.type || 'audio/webm';
      const res = await apiFetch<VoiceAgentResponse>('/ai/voice-command', {
        method: 'POST',
        body: JSON.stringify({
          transcript: '',
          languageMode: languageModeRef.current,
          history: historyRef.current.slice(-10),
          audioBase64,
          mimeType,
        }),
      });
      const transcript = res.transcript || '[Voice command]';
      historyRef.current = [...historyRef.current, { role: 'user' as const, content: transcript }, { role: 'assistant' as const, content: res.spoken_response }].slice(-20);
      setLastTranscript(transcript);
      setLastResponse(res);
      optionsRef.current.onResponse?.(res);
      speak(res.spoken_response, res.language);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Voice command failed.';
      setStatus('error');
      optionsRef.current.onError?.(message);
      if (continuousRef.current) setTimeout(() => { void startMediaRecording(); }, 900);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speak]);

  const startMediaRecording = useCallback(async () => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      optionsRef.current.onError?.('Microphone recording is not supported in this browser.');
      return;
    }
    try {
      unlockSpeech();
      cleanupMedia();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const mimeType = preferredTypes.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      mediaChunksRef.current = [];
      usingFallbackRef.current = true;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) mediaChunksRef.current.push(e.data);
      };
      recorder.onerror = () => {
        cleanupMedia();
        setStatus('error');
        optionsRef.current.onError?.('Microphone recording failed.');
      };
      recorder.onstop = async () => {
        const chunks = mediaChunksRef.current.slice();
        cleanupMedia();
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' });
        if (blob.size < 1024) {
          if (continuousRef.current) setTimeout(() => { void startMediaRecording(); }, 300);
          else setStatus('idle');
          return;
        }
        await submitAudio(blob);
      };

      recorder.start();
      setInterimTranscript('');
      setStatus('listening');
      // Never upload more than ~20 seconds of audio if the user forgets to stop.
      mediaTimeoutRef.current = setTimeout(() => {
        try { if (recorder.state !== 'inactive') recorder.stop(); } catch { /* ignore */ }
      }, 20_000);
    } catch (err) {
      cleanupMedia();
      setStatus('error');
      const name = err instanceof DOMException ? err.name : '';
      const msg =
        name === 'NotAllowedError' ? 'Microphone permission was denied. Allow mic access in the browser address bar.'
          : name === 'NotFoundError' ? 'No microphone was found on this device.'
            : name === 'NotReadableError' ? 'The microphone is busy in another app. Close it and try again.'
              : err instanceof Error ? err.message : 'Microphone permission denied or unavailable.';
      optionsRef.current.onError?.(msg);
    }
  }, [cleanupMedia, submitAudio, unlockSpeech]);

  const stopMediaRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try { rec.stop(); } catch { cleanupMedia(); setStatus('idle'); }
    } else {
      cleanupMedia();
      if (statusRef.current === 'listening') setStatus('idle');
    }
  }, [cleanupMedia]);

  useEffect(() => () => {
    cleanupMedia();
    stopAudio();
    try { recognitionRef.current?.stop?.(); } catch { /* ignore */ }
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  }, [cleanupMedia, stopAudio]);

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
      if (continuousRef.current) setTimeout(() => { if (usingFallbackRef.current) void startMediaRecording(); else startListening(); }, 900);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speak]);

  const startListening = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor || fallbackPreferredRef.current) {
      void startMediaRecording();
      return;
    }
    usingFallbackRef.current = false;
    try { recognitionRef.current?.stop?.(); } catch { /* ignore */ }
    unlockSpeech();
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
      const errCode = e?.error || 'unknown';
      if (errCode === 'no-speech' || errCode === 'aborted') {
        if (continuousRef.current) setTimeout(() => startListening(), 300);
        else setStatus('idle');
        return;
      }
      if (errCode === 'network' || errCode === 'service-not-allowed' || errCode === 'not-allowed' || errCode === 'audio-capture') {
        try { recognition.stop(); } catch { /* ignore */ }
        fallbackPreferredRef.current = true;
        usingFallbackRef.current = true;
        optionsRef.current.onError?.(`Speech recognition unavailable (${errCode}). Switching to secure Gemini audio recording...`);
        void startMediaRecording();
        return;
      }
      setStatus('error');
      optionsRef.current.onError?.(`Speech recognition error: ${errCode}`);
    };
    recognition.onend = () => {
      if (statusRef.current === 'listening' && continuousRef.current) setTimeout(() => startListening(), 300);
      else if (statusRef.current === 'listening') setStatus('idle');
    };
    try {
      recognition.start();
    } catch {
      fallbackPreferredRef.current = true;
      usingFallbackRef.current = true;
      void startMediaRecording();
    }
  }, [submitTranscript, startMediaRecording, unlockSpeech]);

  const stopListening = useCallback(() => {
    continuousRef.current = false;
    setContinuous(false);
    try { recognitionRef.current?.stop?.(); } catch { /* ignore */ }
    stopMediaRecording();
    if (statusRef.current === 'listening') setStatus('idle');
  }, [stopMediaRecording]);

  const toggleListening = useCallback(() => {
    if (statusRef.current === 'listening') {
      if (usingFallbackRef.current) {
        stopMediaRecording();
      } else {
        try { recognitionRef.current?.stop?.(); } catch { /* ignore */ }
        setStatus('idle');
      }
      return;
    }
    if (statusRef.current === 'speaking') stopSpeaking();
    if (usingFallbackRef.current) void startMediaRecording();
    else startListening();
  }, [startListening, startMediaRecording, stopMediaRecording, stopSpeaking]);

  const interrupt = useCallback(() => {
    stopSpeaking();
    if (continuousRef.current) {
      if (usingFallbackRef.current) void startMediaRecording();
      else startListening();
    }
  }, [startListening, startMediaRecording, stopSpeaking]);

  /** Approve or reject a proposed financial mutation from the voice agent. */
  const confirmPending = useCallback(async (token: string, approve: boolean) => {
    setStatus('thinking');
    try {
      const res = await apiFetch<VoiceAgentResponse>('/ai/voice-command', {
        method: 'POST',
        body: JSON.stringify({
          languageMode: languageModeRef.current,
          ...(approve ? { confirmToken: token } : { rejectToken: token }),
        }),
      });
      setLastResponse(res);
      optionsRef.current.onResponse?.(res);
      speak(res.spoken_response, res.language);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not confirm the action.';
      setStatus('error');
      optionsRef.current.onError?.(message);
    }
  }, [speak]);

  return {
    status, languageMode, setLanguageMode, continuous, setContinuous,
    interimTranscript, lastTranscript, lastResponse, isSupported, isMuted, setIsMuted,
    speechRate, setSpeechRate, startListening, stopListening, toggleListening,
    stopSpeaking, interrupt, submitTranscript, speak, confirmPending,
  };
}
