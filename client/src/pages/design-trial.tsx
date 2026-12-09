import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  Activity,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { inr } from '@/lib/format';
import { useSearchParams } from 'react-router-dom';

/* ---------------------------------------------------------------------------
 * Design trial: three directions for the same content.
 * Each direction changes composition, density, hierarchy and motion,
 * not only colour. Palettes are scoped CSS variables; nothing global changes.
 * ------------------------------------------------------------------------- */

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false,
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function useCountUp(target: number, duration = 1300): number {
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduced) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(target * eased);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduced]);
  return value;
}

function Count({ value, format }: { value: number; format?: (n: number) => string }) {
  const n = useCountUp(value);
  return <>{format ? format(n) : Math.round(n).toLocaleString('en-IN')}</>;
}

const PALETTES = {
  a: [
    { name: 'Cerulean', hex: '#0099D1', role: 'primary / links' },
    { name: 'Deep Blue', hex: '#007BA7', role: 'pressed / borders' },
    { name: 'Ice', hex: '#9BDCF3', role: 'headline tint' },
    { name: 'Emerald', hex: '#10B981', role: 'positive delta' },
    { name: 'Jet', hex: '#0A0A0C', role: 'canvas' },
  ],
  b: [
    { name: 'Amber', hex: '#F59E0B', role: 'warm accent' },
    { name: 'Champagne', hex: '#FCD34D', role: 'highlights' },
    { name: 'Rose', hex: '#FF1E6E', role: 'negative / focus' },
    { name: 'Parchment', hex: '#F7F1E6', role: 'ink' },
    { name: 'Ink', hex: '#0B0A09', role: 'canvas' },
  ],
  c: [
    { name: 'Neon Rose', hex: '#FF1E6E', role: 'primary' },
    { name: 'Cyan', hex: '#22D3EE', role: 'secondary' },
    { name: 'Lime', hex: '#A3E635', role: 'success' },
    { name: 'Violet', hex: '#8B5CF6', role: 'AI accent' },
    { name: 'Void', hex: '#05060A', role: 'canvas' },
  ],
} as const;

function Palette({ colors }: { colors: ReadonlyArray<{ name: string; hex: string; role: string }> }) {
  return (
    <div className="dt-palette">
      {colors.map((c) => (
        <div className="dt-swatch" key={c.hex}>
          <span className="dt-swatch-dot" style={{ background: c.hex }} />
          <span className="dt-swatch-meta">
            <strong>{c.name}</strong>
            <code>{c.hex}</code>
            <em>{c.role}</em>
          </span>
        </div>
      ))}
    </div>
  );
}

const INVOICE_LINES = [
  { item: 'Basmati Rice 25kg', qty: 2, rate: 2100 },
  { item: 'Sunflower Oil 15L', qty: 1, rate: 1850 },
  { item: 'Packaging Boxes', qty: 12, rate: 45 },
];

function InvoiceLines({ compact = false }: { compact?: boolean }) {
  const total = INVOICE_LINES.reduce((a, l) => a + l.qty * l.rate, 0);
  return (
    <div className={compact ? 'dt-invoice dt-invoice-compact' : 'dt-invoice'}>
      {INVOICE_LINES.map((l) => (
        <div className="dt-invoice-row" key={l.item}>
          <span>{l.item}</span>
          <span className="dt-num">{l.qty} × {inr(l.rate)}</span>
          <span className="dt-num">{inr(l.qty * l.rate)}</span>
        </div>
      ))}
      <div className="dt-invoice-total">
        <span>Total · GST {compact ? '18%' : 'included'}</span>
        <span className="dt-num">{inr(total)}</span>
      </div>
    </div>
  );
}

function Direction({
  id,
  letter,
  name,
  tagline,
  vars,
  bestFor,
  pros,
  cons,
  a11y,
  children,
}: {
  id: string;
  letter: string;
  name: string;
  tagline: string;
  vars: CSSProperties;
  bestFor: string;
  pros: string[];
  cons: string[];
  a11y: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="dt-direction" style={vars}>
      <header className="dt-direction-head">
        <span className="dt-letter">{letter}</span>
        <div className="min-w-0">
          <h2>{name}</h2>
          <p>{tagline}</p>
        </div>
        <Badge variant="outline" className="dt-best">{bestFor}</Badge>
      </header>
      {children}
      <div className="dt-tradeoffs">
        <div>
          <h3>Strengths</h3>
          <ul>{pros.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
        <div>
          <h3>Trade-offs</h3>
          <ul>{cons.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
        <div>
          <h3>Accessibility &amp; responsive</h3>
          <p>{a11y}</p>
        </div>
      </div>
    </section>
  );
}

const OPTION_META = {
  a: { nav: 'A · Command Deck', title: 'Direction A · Command Deck' },
  b: { nav: 'B · Ledger Editorial', title: 'Direction B · Ledger Editorial' },
  c: { nav: 'C · Neon Terminal', title: 'Direction C · Neon Terminal' },
  mix: { nav: 'Mix · all three', title: 'Three directions for BizPilot' },
} as const;
type TrialOption = keyof typeof OPTION_META;

export function DesignTrialPage() {
  const marqueeRef = useRef<HTMLDivElement>(null);
  const [searchParams] = useSearchParams();
  const requested =
    searchParams.get('option') ??
    (import.meta.env as unknown as Record<string, string | undefined>).VITE_TRIAL_OPTION;
  const option: TrialOption =
    requested && requested in OPTION_META ? (requested as TrialOption) : 'mix';
  const show = (key: TrialOption) => option === 'mix' || option === key;

  return (
    <div className="dt-root mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <style>{`
        .dt-root { --dt-r: 1rem; }
        .dt-root h1, .dt-root h2, .dt-root h3 { font-family: var(--font-heading); }
        .dt-hero { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1rem; margin-bottom: 2rem; }
        .dt-hero h1 { font-size: clamp(1.6rem, 3vw, 2.3rem); font-weight: 700; letter-spacing: -0.02em; }
        .dt-hero p { color: var(--muted-foreground); font-size: 13.5px; max-width: 46rem; margin-top: .35rem; }
        .dt-jump { display: flex; flex-wrap: wrap; gap: .4rem; }
        .dt-jump a { font-size: 11.5px; padding: .35rem .65rem; border: 1px solid var(--border); border-radius: 999px; color: var(--muted-foreground); }
        .dt-jump a:hover { color: var(--foreground); border-color: var(--dt-accent, var(--primary)); }
        .dt-jump a.dt-jump-active { color: var(--foreground); border-color: var(--primary); background: var(--primary-soft); }

        .dt-direction {
          --dt-accent: #0099d1; --dt-accent2: #10b981; --dt-ink: #e6f6fb;
          --dt-surface: #0c1418; --dt-border: rgba(0,153,209,.28); --dt-glow: rgba(0,153,209,.35);
          border: 1px solid var(--border); border-radius: 1.4rem; padding: 1.4rem; margin-bottom: 1.6rem;
          background: color-mix(in srgb, var(--dt-surface) 65%, transparent);
        }
        .dt-direction-head { display: flex; align-items: center; gap: .9rem; margin-bottom: 1.1rem; }
        .dt-letter { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; flex: none; border-radius: .8rem; font-weight: 800; font-family: var(--font-heading); color: var(--dt-accent); border: 1px solid var(--dt-border); background: color-mix(in srgb, var(--dt-accent) 12%, transparent); }
        .dt-direction-head h2 { font-size: 1.2rem; font-weight: 700; letter-spacing: -.01em; }
        .dt-direction-head p { font-size: 12.5px; color: var(--muted-foreground); }
        .dt-best { margin-left: auto; flex: none; font-size: 10.5px; }
        .dt-best:hover { border-color: var(--dt-accent); }

        .dt-grid { display: grid; gap: 1rem; }
        .dt-grid-3 { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }

        .dt-palette { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); margin-bottom: 1rem; }
        .dt-swatch { display: flex; gap: .55rem; align-items: flex-start; border: 1px solid var(--border); border-radius: .8rem; padding: .55rem .6rem; background: rgba(0,0,0,.18); }
        .dt-swatch-dot { width: 1.3rem; height: 1.3rem; border-radius: .45rem; flex: none; box-shadow: 0 0 0 1px rgba(255,255,255,.12) inset, 0 6px 16px -8px currentColor; }
        .dt-swatch-meta { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
        .dt-swatch-meta strong { font-size: 11.5px; }
        .dt-swatch-meta code { font-family: var(--font-mono, ui-monospace, monospace); font-size: 10.5px; color: var(--dt-accent); }
        .dt-swatch-meta em { font-style: normal; font-size: 10px; color: var(--muted-foreground); }

        .dt-num { font-variant-numeric: tabular-nums; letter-spacing: .01em; }
        .dt-invoice { font-size: 12.5px; }
        .dt-invoice-row { display: grid; grid-template-columns: 1fr auto auto; gap: .8rem; padding: .42rem 0; border-bottom: 1px dashed color-mix(in srgb, var(--dt-border) 80%, transparent); align-items: baseline; }
        .dt-invoice-row span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dt-invoice-row span:last-child { font-weight: 600; }
        .dt-invoice-total { display: flex; justify-content: space-between; gap: 1rem; padding-top: .55rem; font-weight: 700; color: var(--dt-ink); }
        .dt-invoice-compact { font-size: 11.5px; }
        .dt-invoice-compact .dt-invoice-row { padding: .3rem 0; }

        .dt-chips { display: flex; flex-wrap: wrap; gap: .35rem; margin-top: .8rem; }
        .dt-chip { font-size: 10.5px; padding: .22rem .5rem; border-radius: 999px; border: 1px solid var(--dt-border); color: var(--dt-accent); background: color-mix(in srgb, var(--dt-accent) 8%, transparent); }

        .dt-tradeoffs { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); margin-top: 1rem; padding-top: .9rem; border-top: 1px solid var(--border); font-size: 12px; }
        .dt-tradeoffs h3 { font-size: 10.5px; text-transform: uppercase; letter-spacing: .12em; color: var(--muted-foreground); margin-bottom: .35rem; }
        .dt-tradeoffs ul { padding-left: 1rem; color: var(--muted-foreground); }
        .dt-tradeoffs li { margin-bottom: .2rem; }
        .dt-tradeoffs p { color: var(--muted-foreground); }

        /* ---------- A · Command Deck ---------- */
        .dt-a-screen { display: grid; gap: .7rem; grid-template-columns: 1fr; }
        @media (min-width: 720px) { .dt-a-screen { grid-template-columns: 1.15fr .85fr; } }
        .dt-a-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55rem; }
        .dt-a-kpi { border: 1px solid var(--dt-border); border-radius: .8rem; padding: .6rem .65rem; background: linear-gradient(180deg, color-mix(in srgb, var(--dt-accent) 9%, transparent), transparent); position: relative; overflow: hidden; animation: dt-fade-up .55s ease both; }
        .dt-a-kpi:nth-child(2) { animation-delay: .08s; } .dt-a-kpi:nth-child(3) { animation-delay: .16s; }
        .dt-a-kpi::after { content: ''; position: absolute; inset: 0; background: radial-gradient(120px 60px at 100% 0%, var(--dt-glow), transparent 70%); animation: dt-breathe 4.5s ease-in-out infinite; pointer-events: none; }
        .dt-a-kpi small { display: flex; align-items: center; gap: .3rem; font-size: 9.5px; text-transform: uppercase; letter-spacing: .09em; color: var(--muted-foreground); }
        .dt-a-kpi strong { display: block; font-size: 1.1rem; margin-top: .2rem; color: var(--dt-ink); }
        .dt-a-kpi em { font-style: normal; font-size: 10px; color: var(--dt-accent2); }
        .dt-a-card { border: 1px solid var(--dt-border); border-radius: .8rem; background: rgba(0,0,0,.22); padding: .7rem; }
        .dt-a-card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: .4rem; font-size: 10.5px; text-transform: uppercase; letter-spacing: .08em; color: var(--muted-foreground); }
        .dt-a-spark { display: flex; align-items: end; gap: 2px; height: 2.2rem; margin-top: .5rem; }
        .dt-a-spark i { flex: 1; border-radius: 1px 1px 0 0; background: linear-gradient(180deg, var(--dt-accent), color-mix(in srgb, var(--dt-accent) 20%, transparent)); transform-origin: bottom; animation: dt-grow .7s cubic-bezier(.2,.8,.2,1) both; }
        .dt-a-cta { display: flex; gap: .45rem; margin-top: .6rem; }

        /* ---------- B · Ledger Editorial ---------- */
        .dt-b-screen { display: grid; gap: 1.4rem; grid-template-columns: 1fr; padding: .4rem .2rem; }
        @media (min-width: 720px) { .dt-b-screen { grid-template-columns: 1.05fr .95fr; align-items: start; } }
        .dt-b-kicker { font-size: 10.5px; text-transform: uppercase; letter-spacing: .2em; color: var(--dt-accent); }
        .dt-b-headline { font-size: clamp(1.4rem, 2.4vw, 2rem); font-weight: 600; letter-spacing: -.02em; line-height: 1.12; margin: .35rem 0 .9rem; color: var(--dt-ink); }
        .dt-b-headline em { font-style: normal; position: relative; display: inline-block; color: var(--dt-accent2); }
        .dt-b-headline em::after { content: ''; position: absolute; left: 0; right: 0; bottom: -.12em; height: 2px; background: var(--dt-accent2); transform: scaleX(0); transform-origin: left; animation: dt-draw 1.1s .35s ease forwards; }
        .dt-b-big { font-size: clamp(2.2rem, 5vw, 3.4rem); font-weight: 700; letter-spacing: -.03em; color: var(--dt-ink); line-height: 1; }
        .dt-b-big small { display: block; font-size: 11px; font-weight: 500; letter-spacing: .14em; text-transform: uppercase; color: var(--muted-foreground); margin-top: .4rem; }
        .dt-b-receipt { border-top: 1px solid var(--dt-border); border-bottom: 1px solid var(--dt-border); padding: .8rem 0; }
        .dt-b-receipt .dt-invoice { font-family: var(--font-mono, ui-monospace, monospace); }
        .dt-b-marquee { overflow: hidden; border-top: 1px dashed var(--dt-border); border-bottom: 1px dashed var(--dt-border); padding: .45rem 0; margin-top: 1rem; mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }
        .dt-b-marquee-track { display: flex; gap: 2rem; width: max-content; animation: dt-marquee 16s linear infinite; font-size: 11px; color: var(--muted-foreground); white-space: nowrap; }
        .dt-b-marquee-track b { color: var(--dt-accent); font-weight: 600; }
        .dt-b-stats { display: flex; gap: 1.6rem; flex-wrap: wrap; margin-top: .9rem; }
        .dt-b-stats div { font-size: 11px; color: var(--muted-foreground); }
        .dt-b-stats strong { display: block; font-size: 1rem; color: var(--dt-ink); font-weight: 600; }

        /* ---------- C · Neon Terminal ---------- */
        .dt-c-frame { border: 1px solid var(--dt-border); border-radius: .9rem; overflow: hidden; background: #05060a; position: relative; }
        .dt-c-frame::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, transparent, rgba(34,211,238,.05) 50%, transparent); height: 45%; animation: dt-scan 5.5s linear infinite; }
        .dt-c-bar { display: flex; align-items: center; gap: .35rem; padding: .5rem .7rem; border-bottom: 1px solid var(--dt-border); background: rgba(255,255,255,.02); font-family: var(--font-mono, ui-monospace, monospace); font-size: 10.5px; color: var(--muted-foreground); }
        .dt-c-bar i { width: .5rem; height: .5rem; border-radius: 999px; background: var(--dt-accent); opacity: .8; }
        .dt-c-bar i:nth-child(2) { background: #f59e0b; } .dt-c-bar i:nth-child(3) { background: var(--dt-accent2); }
        .dt-c-bar span { margin-left: .4rem; }
        .dt-c-body { padding: .8rem; display: grid; gap: .7rem; grid-template-columns: 1fr; }
        @media (min-width: 720px) { .dt-c-body { grid-template-columns: 1.1fr .9fr; } }
        .dt-c-hero { border: 1px solid var(--dt-border); border-radius: .7rem; padding: .8rem; background: radial-gradient(240px 120px at 10% 0%, color-mix(in srgb, var(--dt-accent) 16%, transparent), transparent 70%); }
        .dt-c-label { font-family: var(--font-mono, ui-monospace, monospace); font-size: 9.5px; letter-spacing: .14em; text-transform: uppercase; color: var(--dt-accent2); }
        .dt-c-title { font-size: 1.15rem; font-weight: 700; margin: .3rem 0 .6rem; color: var(--dt-ink); }
        .dt-c-title .dt-caret { display: inline-block; width: .55ch; background: var(--dt-accent); color: transparent; animation: dt-blink 1.1s steps(1) infinite; }
        .dt-c-actions { display: flex; gap: .45rem; flex-wrap: wrap; }
        .dt-c-pill { font-family: var(--font-mono, ui-monospace, monospace); font-size: 10.5px; padding: .3rem .55rem; border-radius: .35rem; border: 1px solid var(--dt-border); color: var(--dt-accent2); }
        .dt-c-tile { border: 1px solid var(--dt-border); border-radius: .7rem; padding: .65rem; background: rgba(255,255,255,.015); transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease; }
        .dt-c-tile:hover { transform: translateY(-2px); border-color: var(--dt-accent); box-shadow: 0 10px 30px -16px var(--dt-accent); }
        .dt-c-tile small { font-family: var(--font-mono, ui-monospace, monospace); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; color: var(--muted-foreground); }
        .dt-c-tile strong { display: block; margin-top: .2rem; font-size: 1.05rem; color: var(--dt-ink); }
        .dt-c-tile em { font-style: normal; font-family: var(--font-mono, ui-monospace, monospace); font-size: 10px; color: var(--dt-accent2); }
        .dt-c-gradient { border: 1px solid transparent; background: linear-gradient(#05060a, #05060a) padding-box, conic-gradient(from var(--dt-angle, 0deg), var(--dt-accent), var(--dt-accent2), var(--dt-accent)) border-box; animation: dt-spin 6s linear infinite; }

        @property --dt-angle { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
        @keyframes dt-spin { to { --dt-angle: 360deg; } }
        @keyframes dt-fade-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        @keyframes dt-breathe { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
        @keyframes dt-grow { from { transform: scaleY(.1); opacity: 0; } to { transform: none; opacity: 1; } }
        @keyframes dt-draw { to { transform: scaleX(1); } }
        @keyframes dt-marquee { to { transform: translateX(-50%); } }
        @keyframes dt-scan { 0% { transform: translateY(-60%); } 100% { transform: translateY(220%); } }
        @keyframes dt-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) {
          .dt-root *, .dt-root *::before, .dt-root *::after { animation: none !important; transition: none !important; }
        }
      `}</style>

      <header className="dt-hero">
        <div>
          <Badge variant="outline" className="mb-3 text-[10.5px]">Design trial · local only</Badge>
          <h1>{OPTION_META[option].title}</h1>
          <p>
            {option === 'mix'
              ? 'Same content, three different design languages: one dense and operational, one editorial and trustworthy, one high-energy and AI-native. Palettes are scoped to each section, so nothing global changes. Motion respects prefers-reduced-motion.'
              : `${OPTION_META[option].title} in full. Use the switcher to compare the other directions. Palettes are scoped to this section, so nothing global changes. Motion respects prefers-reduced-motion.`}
          </p>
        </div>
        <nav className="dt-jump" aria-label="Choose a direction">
          {(['a', 'b', 'c', 'mix'] as const).map((key) => (
            <a key={key} href={`?option=${key}`} className={option === key ? 'dt-jump-active' : undefined}>
              {OPTION_META[key].nav}
            </a>
          ))}
        </nav>
      </header>

      {/* ------------------------------------------------------------------ A */}
      {show('a') && <Direction
        id="direction-a"
        letter="A"
        name="Command Deck"
        tagline="Dense operational cockpit: everything you need today, one glance."
        vars={{ '--dt-accent': '#0099D1', '--dt-accent2': '#10B981', '--dt-ink': '#E6F6FB', '--dt-surface': '#0C1418', '--dt-border': 'rgba(0,153,209,.28)', '--dt-glow': 'rgba(0,153,209,.35)' } as CSSProperties}
        bestFor="Daily ops dashboard"
        pros={['Fastest to scan: 3 KPIs + invoice + actions above the fold', 'Tabular numerals and tight rows make money easy to compare', 'Glow and count-up add life without delaying reading']}
        cons={['Can feel busy on small screens with more than 4 tiles', 'Glow effects lose meaning if every card uses them', 'Dense rows need strong focus states for keyboard users']}
        a11y="Numbers animate from zero: provide a static value for screen readers and honour reduced motion. Glow is decorative only; contrast relies on ink on surface, not the glow."
      >
        <Palette colors={PALETTES.a} />
        <div className="dt-a-screen">
          <div className="dt-a-kpis">
            <div className="dt-a-kpi">
              <small><IndianRupee className="size-3" /> Revenue</small>
              <strong className="dt-num">₹<Count value={482340} /></strong>
              <em>▲ 12.4% vs last month</em>
            </div>
            <div className="dt-a-kpi">
              <small><TrendingUp className="size-3" /> Net profit</small>
              <strong className="dt-num">₹<Count value={96120} /></strong>
              <em>26.7% net margin</em>
            </div>
            <div className="dt-a-kpi">
              <small><Timer className="size-3" /> Receivables</small>
              <strong className="dt-num">₹<Count value={124800} /></strong>
              <em className="text-[color:var(--dt-accent)]">53% collected</em>
            </div>
          </div>
          <div className="dt-a-card">
            <div className="dt-a-card-head"><span>Invoice · INV/2026-27/0002</span><Badge variant="outline" className="text-[9px]">Sent</Badge></div>
            <InvoiceLines compact />
            <div className="dt-a-spark" aria-hidden="true">
              {[38, 52, 44, 66, 58, 74, 63, 82, 71, 90, 78, 96].map((h, i) => (
                <i key={i} style={{ height: `${h}%`, animationDelay: `${i * 45}ms` }} />
              ))}
            </div>
            <div className="dt-a-cta">
              <Button size="sm" className="h-7 text-[11.5px]">New invoice</Button>
              <Button size="sm" variant="outline" className="h-7 text-[11.5px]">View all</Button>
            </div>
          </div>
        </div>
        <div className="dt-chips">
          {['count-up', 'staggered fade-up', 'breathing glow', 'bar grow'].map((m) => <span className="dt-chip" key={m}>{m}</span>)}
        </div>
      </Direction>}

      {/* ------------------------------------------------------------------ B */}
      {show('b') && <Direction
        id="direction-b"
        letter="B"
        name="Ledger Editorial"
        tagline="Quiet, typographic and premium: numbers read like a well-set annual report."
        vars={{ '--dt-accent': '#F59E0B', '--dt-accent2': '#FF1E6E', '--dt-ink': '#F7F1E6', '--dt-surface': '#14110B', '--dt-border': 'rgba(245,158,11,.25)' } as CSSProperties}
        bestFor="Finance & reports"
        pros={['Highest trust signal: generous space, no visual noise', 'Big number + narrative pairs explain, not just display', 'Marquee and underline draw attention slowly and calmly']}
        cons={['Lower information density: fewer metrics per screen', 'Warm amber palette can clash with the existing cerulean brand', 'Needs strong typographic discipline to avoid feeling empty']}
        a11y="Large type improves legibility; keep body text at 16px+ and contrast ≥ 4.5:1. The marquee must pause on hover/focus and be hidden from screen readers if decorative."
      >
        <Palette colors={PALETTES.b} />
        <div className="dt-b-screen">
          <div>
            <p className="dt-b-kicker">This month · Sharma Traders</p>
            <h3 className="dt-b-headline">
              The ledger,<br />read like a <em>letter</em>.
            </h3>
            <p className="dt-b-big">
              {inr(15000)}
              <small>Revenue collected &amp; billed</small>
            </p>
            <div className="dt-b-stats">
              <div><strong>{inr(6000)}</strong>Gross profit</div>
              <div><strong>{inr(4000)}</strong>Net profit</div>
              <div><strong>40%</strong>Gross margin</div>
            </div>
          </div>
          <div>
            <div className="dt-b-receipt">
              <InvoiceLines />
            </div>
            <div className="dt-b-marquee" aria-hidden="true">
              <div className="dt-b-marquee-track" ref={marqueeRef}>
                {[0, 1].map((copy) => (
                  <span key={copy}>
                    Collected <b>{inr(8000)}</b> · Outstanding <b>{inr(7000)}</b> · Overdue <b>{inr(0)}</b> · Expenses <b>{inr(2000)}</b> ·&nbsp;
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="dt-chips">
          {['underline draw', 'slow marquee', 'fade/rise', 'dashed rules'].map((m) => <span className="dt-chip" key={m}>{m}</span>)}
        </div>
      </Direction>}

      {/* ------------------------------------------------------------------ C */}
      {show('c') && <Direction
        id="direction-c"
        letter="C"
        name="Neon Terminal"
        tagline="High-contrast, mono-labelled and playful: built for the AI-native side of the product."
        vars={{ '--dt-accent': '#FF1E6E', '--dt-accent2': '#22D3EE', '--dt-ink': '#E8FBFF', '--dt-surface': '#05060A', '--dt-border': 'rgba(34,211,238,.3)' } as CSSProperties}
        bestFor="AI assistant & voice"
        pros={['Strong identity: instantly different from every competitor', 'Terminal framing makes AI/tool output feel native', 'Hover lift + scanline create delight without blocking flow']}
        cons={['Heavy neon gets tiring on long finance tables', 'Monospace everywhere hurts readability for paragraphs', 'Rose/cyan can fail contrast on small muted labels if unchecked']}
        a11y="Scanline and blinking caret are decorative; disable them under reduced motion and keep the caret non-essential. Never rely on neon colour alone for status: pair with icons or text."
      >
        <Palette colors={PALETTES.c} />
        <div className="dt-c-frame">
          <div className="dt-c-bar"><i /><i /><i /><span>bizpilot ~ invoices</span></div>
          <div className="dt-c-body">
            <div className="dt-c-hero">
              <p className="dt-c-label">daily core</p>
              <p className="dt-c-title">Create invoice<span className="dt-caret">_</span></p>
              <InvoiceLines compact />
              <div className="dt-c-actions">
                <Button size="sm" className="h-7 text-[11.5px]">Pick customer</Button>
                <Button size="sm" variant="outline" className="h-7 text-[11.5px]">Add items</Button>
                <span className="dt-c-pill">GST auto</span>
              </div>
            </div>
            <div className="grid gap-2">
              <div className="dt-c-tile dt-c-gradient">
                <small><Sparkles className="mb-1 size-3" /> AI assistant</small>
                <strong>Ask about your business</strong>
                <em>grounded in your data</em>
              </div>
              <div className="dt-c-tile">
                <small><Activity className="mb-1 size-3" /> Today</small>
                <strong className="dt-num">₹<Count value={31860} /></strong>
                <em>3 invoices · 1 payment</em>
              </div>
              <div className="dt-c-tile">
                <small><ShieldCheck className="mb-1 size-3" /> Trust</small>
                <strong>Your data stays yours</strong>
                <em>no AI training on your data</em>
              </div>
            </div>
          </div>
        </div>
        <div className="dt-chips">
          {['scanline sweep', 'blinking caret', 'gradient border', 'hover lift'].map((m) => <span className="dt-chip" key={m}>{m}</span>)}
        </div>
      </Direction>}

      {option === 'mix' && (
      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-[15px] flex items-center gap-2"><Zap className="size-4 text-primary-2" /> Recommendation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-[13px] text-muted-foreground">
          <p>
            <strong className="text-foreground">A · Command Deck</strong> for the dashboard and daily invoicing flow:
            it is the only direction that stays readable as a working screen all day.
          </p>
          <p>
            <strong className="text-foreground">B · Ledger Editorial</strong> for reports, P&amp;L and anything the user
            screenshots for their accountant.
          </p>
          <p>
            <strong className="text-foreground">C · Neon Terminal</strong> for the AI assistant, voice and operator screens,
            where the energy is the point.
          </p>
          <p className="text-[12px]">
            Or pick one direction for the whole product. Tell me A, B or C (or a mix) and I’ll implement it for real.
          </p>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
