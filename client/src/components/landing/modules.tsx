import {
  LayoutDashboard,
  PackageSearch,
  Calculator,
  Bot,
  FlaskConical,
  ScanText,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Module = {
  title: string;
  description: string;
  helper: string;
  icon: LucideIcon;
  accent: string;
  mock: string;
};

const MODULES: Module[] = [
  {
    title: 'Smart Dashboard',
    description:
      'Live ₹ revenue, profit, receivables, and stock value at a glance — with a Business Health Score that tracks how your business is really doing.',
    helper: 'See your cash, stock, and health in one view so you know what to fix today.',
    icon: LayoutDashboard,
    accent: 'bg-primary/10 text-primary-2',
    mock: 'from-primary/20 via-card to-card',
  },
  {
    title: 'AI Inventory Manager',
    description:
      'Auto-track stock, get low-stock and reorder alerts, and know exactly what to restock before it costs you a sale.',
    helper: 'Never miss a reorder: spot low stock early and plan purchases with confidence.',
    icon: PackageSearch,
    accent: 'bg-success/10 text-success',
    mock: 'from-success/15 via-card to-card',
  },
  {
    title: 'Profit & Loss Engine',
    description:
      'Real gross and net profit after COGS, transport, and overheads — with GST-aware calculations in Indian Rupees.',
    helper: 'Know true profit per period so pricing and costs stay under control.',
    icon: Calculator,
    accent: 'bg-warning/10 text-warning',
    mock: 'from-warning/15 via-card to-card',
  },
  {
    title: 'BizPilot AI Chatbot',
    description:
      'Ask questions about your business in plain language. Get clear, data-backed answers and next steps from your AI advisor.',
    helper: 'Ask “what should I restock?” or “who owes me?” and get answers from your data.',
    icon: Bot,
    accent: 'bg-primary/15 text-primary-2',
    mock: 'from-accent-rose/15 via-card to-card',
  },
  {
    title: 'What-If Simulator',
    description:
      'Model price changes, discounts, or new purchases and see the impact on margin and cash flow before you commit.',
    helper: 'Test price or discount changes before you commit, and protect your margin.',
    icon: FlaskConical,
    accent: 'bg-primary-2/10 text-primary-2',
    mock: 'from-primary-2/15 via-card to-card',
  },
  {
    title: 'OCR Invoice Scanner',
    description:
      'Snap a photo of a bill or invoice and let AI extract items, amounts, and GST details — no manual entry.',
    helper: 'Turn paper bills into clean records fast, without typing line by line.',
    icon: ScanText,
    accent: 'bg-accent-rose-soft text-accent-rose-hover',
    mock: 'from-accent-rose/10 via-card to-card',
  },
];

export function ModulesSection() {
  return (
    <section id="features" className="scroll-mt-24 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-2">Core modules</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Everything you need to run and grow
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            A focused toolkit for Indian wholesalers, distributors, and shop owners — from billing to business
            intelligence.
          </p>
        </div>

        <div className="space-y-6">
          {MODULES.map((mod, idx) => (
            <Card
              key={mod.title}
              className="overflow-hidden border-border/70 transition-all hover:border-primary-2/25 hover:shadow-lg hover:shadow-primary/5"
            >
              <CardContent className="p-0">
                <div
                  className={cn(
                    'grid gap-0 md:grid-cols-2',
                    idx % 2 === 1 ? 'md:[&>*:first-child]:order-2' : '',
                  )}
                >
                  <div
                    className={cn(
                      'flex min-h-[220px] items-center justify-center bg-gradient-to-br p-6 sm:p-8',
                      mod.mock,
                    )}
                  >
                    <div className="w-full max-w-sm rounded-xl border border-border bg-card/90 p-4 shadow-lg">
                      <div className={cn('mb-3 grid size-10 place-items-center rounded-lg', mod.accent)}>
                        <mod.icon className="size-5" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-2.5 w-3/4 rounded bg-foreground/20" />
                        <div className="h-2 w-full rounded bg-muted-foreground/30" />
                        <div className="h-2 w-5/6 rounded bg-muted-foreground/20" />
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          <div className="h-10 rounded-lg border border-border bg-surface-input" />
                          <div className="h-10 rounded-lg border border-border bg-surface-input" />
                          <div className="h-10 rounded-lg border border-border bg-surface-input" />
                        </div>
                      </div>
                      <p className="mt-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        Preview mockup
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
                    <div className={cn('mb-3 inline-flex w-fit items-center gap-2 rounded-lg px-2.5 py-1 text-xs font-medium', mod.accent)}>
                      <mod.icon className="size-3.5" />
                      {mod.title}
                    </div>
                    <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{mod.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{mod.description}</p>
                    <p className="mt-3 text-sm font-medium text-foreground/90">{mod.helper}</p>
                    <div className="mt-6">
                      <Button asChild size="sm">
                        <Link to="/demo">
                          Try this in demo <ArrowRight className="ml-1 size-4" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
