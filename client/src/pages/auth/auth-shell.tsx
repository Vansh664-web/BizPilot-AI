import type { ReactNode } from 'react';

/**
 * AuthShell — split layout wrapper for auth pages.
 * Left: animated brand/mesh panel. Right: form content.
 */
export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-background">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 size-[500px] rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute -bottom-32 -right-20 size-[400px] rounded-full bg-[var(--primary-2)]/15 blur-[100px]" />
        <div className="absolute left-1/2 top-1/3 size-[300px] -translate-x-1/2 rounded-full bg-info/10 blur-[100px]" />
      </div>

      <div className="relative mx-auto grid min-h-dvh w-full max-w-[1400px] lg:grid-cols-2">
        {/* Left panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
          <div className="absolute inset-4 rounded-[28px] border border-white/10 bg-gradient-to-br from-[#121a36] via-[#151e3a] to-[#0f1730] shadow-2xl" />
          <div className="absolute inset-4 overflow-hidden rounded-[28px]">
            <div className="absolute -left-20 -top-20 size-72 rounded-full bg-primary/30 blur-3xl animate-float" />
            <div className="absolute -bottom-16 right-0 size-80 rounded-full bg-[var(--primary-2)]/25 blur-3xl animate-float" style={{ animationDelay: '2s' }} />
            <div className="absolute right-10 top-1/3 size-40 rounded-full bg-info/20 blur-2xl animate-float" style={{ animationDelay: '4s' }} />
            {/* Grid pattern */}
            <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
            {/* Floating shapes */}
            <div className="absolute left-12 top-32 h-20 w-20 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm rotate-12 animate-float" style={{ animationDelay: '1s' }} />
            <div className="absolute right-16 top-48 h-14 w-14 rounded-full border border-primary/30 bg-primary/10 animate-float" style={{ animationDelay: '3s' }} />
            <div className="absolute bottom-40 left-20 h-16 w-28 rounded-2xl border border-info/20 bg-info/5 backdrop-blur-sm -rotate-6 animate-float" style={{ animationDelay: '5s' }} />
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-2xl gradient-primary text-white shadow-lg shadow-primary/30">
                <span className="text-sm font-extrabold">BP</span>
              </div>
              <div>
                <p className="font-heading text-lg font-semibold text-white">BizPilot AI</p>
                <p className="text-xs text-slate-400">Business OS for Indian trade</p>
              </div>
            </div>
          </div>

          <div className="relative z-10 max-w-md">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary-foreground/90 text-indigo-200">
              <span className="size-1.5 rounded-full bg-success animate-pulse" />
              AI-powered business intelligence
            </p>
            <h2 className="font-heading text-4xl font-bold leading-tight text-white xl:text-5xl">
              Run your business with <span className="gradient-text">clarity.</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              Inventory, billing, customers, reports, and AI insights — all in one secure workspace built for Indian wholesalers, distributors, and shop owners.
            </p>

            <div className="mt-8 grid grid-cols-3 gap-3">
              {[
                { label: 'GST-ready billing', value: '₹' },
                { label: 'Real-time insights', value: 'AI' },
                { label: 'Secure & private', value: '🔒' },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                  <div className="text-lg font-semibold text-white">{item.value}</div>
                  <div className="mt-1 text-[11px] leading-snug text-slate-400">{item.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-2 text-[11px] text-slate-500">
            <span className="size-1.5 rounded-full bg-success/80" />
            Server-side AI · RLS on every table · Your data stays yours
          </div>
        </div>

        {/* Right panel */}
        <div className="flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-[440px] animate-fade-slide-up">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="grid size-10 place-items-center rounded-xl gradient-primary text-white shadow-lg shadow-primary/30">
                <span className="text-sm font-extrabold">BP</span>
              </div>
              <div>
                <p className="font-heading text-base font-semibold">BizPilot AI</p>
                <p className="text-[11px] text-muted-foreground">Business OS for Indian trade</p>
              </div>
            </div>

            <div className="glass-card rounded-[24px] p-6 sm:p-8">
              <div className="mb-6">
                <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
                {description && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>}
              </div>
              {children}
            </div>

            <p className="mt-6 text-center text-[11px] text-muted-foreground/70">
              By continuing, you agree to use BizPilot AI responsibly. Your business data remains private.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
