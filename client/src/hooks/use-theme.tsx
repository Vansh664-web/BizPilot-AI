import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * BizPilot runs on one dark theme: Jet Black surfaces with Cerulean Blue and
 * Neon Rose accents. The accent can be re-themed without touching the layout.
 */
export type Theme = 'dark';
export type Accent = 'cerulean' | 'emerald' | 'violet';

export const ACCENTS: Array<{ id: Accent; label: string; hint: string; swatch: string }> = [
  { id: 'cerulean', label: 'Cerulean', hint: 'Default', swatch: '#0099d1' },
  { id: 'emerald', label: 'Emerald', hint: 'Growth', swatch: '#10b981' },
  { id: 'violet', label: 'Violet', hint: 'Premium', swatch: '#8b5cf6' },
];

const ACCENT_KEY = 'bizpilot:accent';

function readAccent(): Accent {
  try {
    const saved = window.localStorage.getItem(ACCENT_KEY);
    if (saved === 'emerald' || saved === 'violet' || saved === 'cerulean') return saved;
  } catch {
    // storage blocked: fall back to the default accent
  }
  return 'cerulean';
}

interface ThemeContextValue {
  theme: Theme;
  accent: Accent;
  setAccent: (accent: Accent) => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [accent, setAccentState] = useState<Accent>(readAccent);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('dark');
    root.classList.remove('light');
    root.style.colorScheme = 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', '#0A0A0C');
    try {
      window.localStorage.setItem('bizpilot:theme', 'dark');
    } catch {
      // ignore blocked storage
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (accent === 'cerulean') root.removeAttribute('data-accent');
    else root.setAttribute('data-accent', accent);
    try {
      window.localStorage.setItem(ACCENT_KEY, accent);
    } catch {
      // ignore blocked storage
    }
  }, [accent]);

  const setAccent = useCallback((next: Accent) => setAccentState(next), []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: 'dark',
      accent,
      setAccent,
      setTheme: () => {},
      toggleTheme: () => {},
    }),
    [accent, setAccent],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
