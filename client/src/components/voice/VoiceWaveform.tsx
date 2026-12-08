import { useEffect, useRef } from 'react';

export function VoiceWaveform({ active, mode }: { active: boolean; mode: 'listening' | 'speaking' | 'idle' }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const bars = 24;
    const styles = getComputedStyle(document.documentElement);
    const primary = styles.getPropertyValue('--primary').trim() || '#007ba7';
    const primary2 = styles.getPropertyValue('--accent-rose').trim() || '#ff1e6e';
    const draw = (t: number) => {
      const w = canvas.width = canvas.clientWidth * devicePixelRatio;
      const h = canvas.height = canvas.clientHeight * devicePixelRatio;
      ctx.clearRect(0, 0, w, h);
      const gap = w * 0.02;
      const bw = (w - gap * (bars - 1)) / bars;
      for (let i = 0; i < bars; i++) {
        const phase = t / (mode === 'speaking' ? 180 : 240) + i * 0.45;
        const amp = active ? (0.25 + 0.75 * Math.abs(Math.sin(phase)) * (0.6 + 0.4 * Math.sin(phase * 0.7))) : 0.12;
        const bh = Math.max(h * 0.12, h * amp);
        const x = i * (bw + gap);
        const y = (h - bh) / 2;
        ctx.fillStyle = mode === 'speaking' ? primary2 : mode === 'listening' ? primary : `${primary}66`;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, bh, bw / 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active, mode]);

  return <canvas ref={canvasRef} className="h-12 w-full" aria-hidden="true" />;
}
