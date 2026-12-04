/**
 * BizPilot AI — Central SoundManager
 * Generates short, professional UI tones via Web Audio API.
 * No external audio files required; respects user preference and autoplay policy.
 */

export type SoundName =
  | 'click'
  | 'nav'
  | 'hover'
  | 'success'
  | 'error'
  | 'warning'
  | 'notification'
  | 'modalOpen'
  | 'modalClose'
  | 'login'
  | 'logout'
  | 'aiDone';

type SoundPrefs = {
  enabled: boolean;
  volume: number; // 0..1
};

const PREF_KEY = 'bizpilot:sound-prefs';
const DEFAULT_PREFS: SoundPrefs = { enabled: false, volume: 0.3 };

function loadPrefs(): SoundPrefs {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<SoundPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_PREFS.enabled,
      volume: typeof parsed.volume === 'number' ? Math.min(1, Math.max(0, parsed.volume)) : DEFAULT_PREFS.volume,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs: SoundPrefs) {
  try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
}

class SoundManagerImpl {
  private ctx: AudioContext | null = null;
  private prefs: SoundPrefs = loadPrefs();
  private unlocked = false;
  private lastHoverAt = 0;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.unlocked = true;
        this.ensureCtx();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock);
      window.addEventListener('touchstart', unlock, { passive: true });
    }
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() { this.listeners.forEach((fn) => fn()); }

  getPrefs(): SoundPrefs { return { ...this.prefs }; }

  setEnabled(enabled: boolean) {
    this.prefs.enabled = enabled;
    savePrefs(this.prefs);
    this.emit();
  }

  setVolume(volume: number) {
    this.prefs.volume = Math.min(1, Math.max(0, volume));
    savePrefs(this.prefs);
    this.emit();
  }

  toggle() { this.setEnabled(!this.prefs.enabled); }

  play(name: SoundName) {
    if (!this.prefs.enabled || !this.unlocked) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      // Still allow sounds? User asked to respect prefers-reduced-motion for animations; sounds are separate.
      // We'll keep sounds but they're subtle anyway.
    }
    const ctx = this.ensureCtx();
    if (!ctx) return;

    // Throttle hover sounds
    if (name === 'hover') {
      const now = Date.now();
      if (now - this.lastHoverAt < 120) return;
      this.lastHoverAt = now;
    }

    try {
      this.render(name, ctx);
    } catch {
      // ignore audio errors
    }
  }

  private tone(ctx: AudioContext, opts: {
    freq: number; freq2?: number; type?: OscillatorType;
    start: number; dur: number; gain: number; attack?: number; decay?: number;
  }) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, opts.start);
    if (opts.freq2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freq2), opts.start + opts.dur);
    const vol = opts.gain * this.prefs.volume;
    const attack = opts.attack ?? 0.005;
    const decay = opts.decay ?? opts.dur;
    gain.gain.setValueAtTime(0.0001, opts.start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), opts.start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, opts.start + decay);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(opts.start);
    osc.stop(opts.start + opts.dur + 0.05);
  }

  private noise(ctx: AudioContext, start: number, dur: number, gain: number, highpass = 800) {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const g = ctx.createGain();
    const vol = gain * this.prefs.volume;
    g.gain.setValueAtTime(Math.max(0.0001, vol), start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  private render(name: SoundName, ctx: AudioContext) {
    const t = ctx.currentTime;
    const v = this.prefs.volume;
    if (v <= 0) return;

    switch (name) {
      case 'click':
        this.tone(ctx, { freq: 1200, freq2: 700, type: 'sine', start: t, dur: 0.08, gain: 0.18, attack: 0.002, decay: 0.07 });
        this.noise(ctx, t, 0.02, 0.04, 2000);
        break;
      case 'nav':
        this.tone(ctx, { freq: 900, freq2: 1400, type: 'sine', start: t, dur: 0.12, gain: 0.12, attack: 0.003, decay: 0.11 });
        break;
      case 'hover':
        this.tone(ctx, { freq: 1800, type: 'sine', start: t, dur: 0.03, gain: 0.04, attack: 0.001, decay: 0.025 });
        break;
      case 'success':
        this.tone(ctx, { freq: 523.25, type: 'sine', start: t, dur: 0.18, gain: 0.2, attack: 0.005, decay: 0.16 });
        this.tone(ctx, { freq: 783.99, type: 'sine', start: t + 0.08, dur: 0.22, gain: 0.18, attack: 0.005, decay: 0.2 });
        break;
      case 'error':
        this.tone(ctx, { freq: 220, freq2: 140, type: 'triangle', start: t, dur: 0.22, gain: 0.18, attack: 0.005, decay: 0.2 });
        break;
      case 'warning':
        this.tone(ctx, { freq: 440, type: 'sine', start: t, dur: 0.12, gain: 0.16, attack: 0.005, decay: 0.11 });
        this.tone(ctx, { freq: 349.23, type: 'sine', start: t + 0.1, dur: 0.16, gain: 0.14, attack: 0.005, decay: 0.15 });
        break;
      case 'notification':
        this.tone(ctx, { freq: 1318.5, type: 'sine', start: t, dur: 0.12, gain: 0.14, attack: 0.002, decay: 0.1 });
        this.tone(ctx, { freq: 1568, type: 'sine', start: t + 0.06, dur: 0.18, gain: 0.12, attack: 0.002, decay: 0.16 });
        break;
      case 'modalOpen':
        this.tone(ctx, { freq: 500, freq2: 800, type: 'sine', start: t, dur: 0.12, gain: 0.1, attack: 0.004, decay: 0.11 });
        break;
      case 'modalClose':
        this.tone(ctx, { freq: 700, freq2: 450, type: 'sine', start: t, dur: 0.1, gain: 0.09, attack: 0.004, decay: 0.09 });
        break;
      case 'login':
        this.tone(ctx, { freq: 523.25, type: 'sine', start: t, dur: 0.15, gain: 0.16, attack: 0.005, decay: 0.14 });
        this.tone(ctx, { freq: 659.25, type: 'sine', start: t + 0.07, dur: 0.15, gain: 0.15, attack: 0.005, decay: 0.14 });
        this.tone(ctx, { freq: 783.99, type: 'sine', start: t + 0.14, dur: 0.25, gain: 0.14, attack: 0.005, decay: 0.23 });
        break;
      case 'logout':
        this.tone(ctx, { freq: 783.99, freq2: 523.25, type: 'sine', start: t, dur: 0.2, gain: 0.14, attack: 0.005, decay: 0.18 });
        break;
      case 'aiDone':
        this.tone(ctx, { freq: 1046.5, type: 'sine', start: t, dur: 0.08, gain: 0.1, attack: 0.002, decay: 0.07 });
        this.tone(ctx, { freq: 1318.5, type: 'sine', start: t + 0.05, dur: 0.12, gain: 0.08, attack: 0.002, decay: 0.11 });
        this.tone(ctx, { freq: 1568, type: 'sine', start: t + 0.1, dur: 0.18, gain: 0.07, attack: 0.002, decay: 0.16 });
        break;
    }
  }
}

export const SoundManager = new SoundManagerImpl();
