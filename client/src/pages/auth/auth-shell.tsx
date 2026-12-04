import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, ReceiptText, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from '@/components/brand';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { cn } from '@/lib/utils';

const STATS = [
  {
    label: 'Monthly revenue',
    value: '₹12,45,000',
    delta: '+24.8%',
    deltaClass: 'text-success',
    icon: TrendingUp,
  },
  {
    label: 'Invoices this month',
    value: '1,284',
    delta: '+112',
    deltaClass: 'text-info',
    icon: ReceiptText,
  },
  {
    label: 'Payments on time',
    value: '98.6%',
    delta: 'Healthy',
    deltaClass: 'text-success',
    icon: ShieldCheck,
  },
  {
    label: 'Hours saved by AI',
    value: '4.2h',
    delta: 'per week',
    deltaClass: 'text-primary',
    icon: Sparkles,
  },
];

/**
 * AuthShell — split layout wrapper for auth pages.
 * Left: aurora brand panel with live-looking glass stat cards.
 * Right: focused form card.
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
  const reduceMotion = useReducedMotion();

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-background">
      <div className="absolute right-4 top-4 z-30 sm:right-6 sm:top-5">
        <ThemeToggle />
      </div>

      <div className="relative grid min-h-dvh w-full lg:grid-cols-[54%_46%]">
        {/* Left panel */}
        <div className="relative hidden overflow-hidden border-r border-border/60 bg-[var(--sidebar-bg)] lg:flex lg:flex-col">
          {/* Aurora mesh */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -left-24 -top-24 size-[520px] rounded-full bg-primary/25 blur-[130px]" />
            <div className="absolute -right-16 top-1/4 size-[420px] rounded-full bg-[var(--primary-2)]/25 blur-[120px]" />
            <div className="absolute -bottom-24 left-1/4 size-[460px] rounded-full bg-[var(--primary-3)]/15 blur-[130px]" />
            <div className="absolute left-1/2 top-1/2 size-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-info/10 blur-[100px]" />
            <div
              className="absolute inset-0 opacity-[0.05]"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(148,163,184,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.6) 1px, transparent 1px)',
                backgroundSize: '52px 52px',
                maskImage: 'radial-gradient(ellipse 70% 60% at 50% 40%, black, transparent 75%)',
              }}
            />
            <div className="noise absolute inset-0" />
          </div>

          <div className="relative z-10 flex h-full flex-col justify-between gap-8 p-8 xl:p-12">
            <div className="flex items-center justify-between">
              <Brand linkTo="/" />
              <Link
                to="/"
                className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-card/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground backdrop-blur transition-colors hover:border-primary/40 hover:text-foreground"
              >
                Back to website <ArrowUpRight className="size-3" />
              </Link>
            </div>

            <div className="max-w-lg">
              <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary backdrop-blur">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-success" />
                </span>
                AI-native business OS
              </span>
              <h1 className="font-heading text-[34px] font-bold leading-[1.1] tracking-tight xl:text-[44px]">
                Your Business.
                <br />
                Your Data.
                <br />
                <span className="gradient-text">Your AI Growth Partner.</span>
              </h1>
              <p className="mt-4 max-w-md text-[13.5px] leading-relaxed text-muted-foreground xl:text-sm">
                Inventory, GST billing, customers, cashflow and AI insights — one secure
                workspace built for Indian wholesalers, distributors and shop owners.
              </p>
            </div>

            {/* Floating glass stat cards */}
            <div className="grid max-w-xl grid-cols-2 gap-3">
              {STATS.map((stat, i) => (
                <motion.div
                  key={stat.label}
                  initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                  animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.1 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                >
                  <div
                    className={cn('glass-card noise rounded-2xl border-border/70 p-4', !reduceMotion && 'animate-float')}
                    style={reduceMotion ? undefined : { animationDelay: `${i * 0.6}s` }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                        <stat.icon className="size-4" />
                      </span>
                      <span className={`text-[10.5px] font-semibold ${stat.deltaClass}`}>{stat.delta}</span>
                    </div>
                    <p className="mt-3 font-heading text-xl font-bold tracking-tight num">{stat.value}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">{stat.label}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-2">
                <span className="flex -space-x-2">
                  {['from-primary to-primary-2', 'from-primary-2 to-primary-3', 'from-info to-primary'].map((g, i) => (
                    <span
                      key={i}
                      className={`grid size-6 place-items-center rounded-full bg-gradient-to-br ${g} text-[8px] font-bold text-white ring-2 ring-[var(--sidebar-bg)]`}
                    >
                      {['AK', 'RS', 'MP'][i]}
                    </span>
                  ))}
                </span>
                Trusted by 2,400+ Indian businesses
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-success" /> RLS on every table
              </span>
            </div>
          </div>
        </div>

        {/* Right panel */}
        <div className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8 lg:px-10">
          <div className="w-full max-w-[430px] animate-fade-slide-up">
            <div className="mb-7 flex items-center gap-3 lg:hidden">
              <Brand />
            </div>

            <div className="relative overflow-hidden rounded-[26px] border border-border/70 bg-card/80 p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05),0_24px_64px_-24px_rgba(0,0,0,0.35)] backdrop-blur-2xl sm:p-8">
              <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
              <div className="pointer-events-none absolute -right-16 -top-16 size-40 rounded-full bg-primary/10 blur-3xl" />

              <div className="relative mb-6">
                <h2 className="font-heading text-[26px] font-semibold leading-tight tracking-tight sm:text-[28px]">
                  {title}
                </h2>
                {description && (
                  <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{description}</p>
                )}
              </div>
              <div className="relative">{children}</div>
            </div>

            <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground/80">
              <ShieldCheck className="size-3.5 text-success" />
              Protected by Supabase Auth · Your data stays yours.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
