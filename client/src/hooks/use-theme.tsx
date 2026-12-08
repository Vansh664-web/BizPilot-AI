import { createContext, useContext, useEffect, useMemo } from 'react';

/**
 * BizPilot runs on a single locked theme: Jet Black surfaces with Cerulean
 * Blue and Neon Rose accents. The hook keeps the old API surface so existing
 * consumers keep working, but the theme can no longer drift to light mode.
 */
export type Theme = 'dark';

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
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

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: 'dark',
      setTheme: () => {},
      toggleTheme: () => {},
    }),
    [],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
