import { useEffect, useRef, useState } from 'react';

/**
 * Smoothly animates from the current value to the next one.
 * Starts at zero on mount so dashboard numbers count up once, and collapses
 * straight to the final value when the user prefers reduced motion.
 */
export function useAnimatedNumber(target: number, duration = 700): number {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [value, setValue] = useState(0);
  // Mirrors the last displayed value so an effect re-run (React StrictMode runs
  // effects twice in dev) restarts from where we are instead of skipping ahead.
  const valueRef = useRef(0);
  valueRef.current = value;

  useEffect(() => {
    const from = valueRef.current;
    if (from === safeTarget) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(safeTarget);
      return;
    }

    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = progress >= 1 ? safeTarget : from + (safeTarget - from) * eased;
      valueRef.current = next;
      setValue(next);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [safeTarget, duration]);

  return value;
}
