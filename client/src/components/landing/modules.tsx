import {
  LayoutDashboard,
  PackageSearch,
  Calculator,
  Bot,
  FlaskConical,
  ScanText,
  type LucideIcon,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type Module = {
  title: string;
  description: string;
  icon: LucideIcon;
  className?: string;
  accent: string;
};

const MODULES: Module[] = [
  {
    title: 'Smart Dashboard',
    description:
      'Live ₹ revenue, profit, receivables, and stock value at a glance — with a Business Health Score that tracks how your business is really doing.',
    icon: LayoutDashboard,
    className: 'md:col-span-2',
    accent: 'bg-primary/10 text-primary',
  },
  {
    title: 'AI Inventory Manager',
    description:
      'Auto-track stock, get low-stock and reorder alerts, and know exactly what to restock before it costs you a sale.',
    icon: PackageSearch,
    accent: 'bg-emerald-500/10 text-emerald-600',
  },
  {
    title: 'Profit & Loss Engine',
    description:
      'Real gross and net profit after COGS, transport, and overheads — with GST-aware calculations in Indian Rupees.',
    icon: Calculator,
    accent: 'bg-amber-500/10 text-amber-600',
  },
  {
    title: 'BizPilot AI Chatbot',
    description:
      'Ask questions about your business in plain language. Get clear, data-backed answers and next steps from your AI advisor.',
    icon: Bot,
    className: 'md:col-span-2',
    accent: 'bg-indigo-500/10 text-indigo-600',
  },
  {
    title: 'What-If Simulator',
    description:
      'Model price changes, discounts, or new purchases and see the impact on margin and cash flow before you commit.',
    icon: FlaskConical,
    accent: 'bg-sky-500/10 text-sky-600',
  },
  {
    title: 'OCR Invoice Scanner',
    description:
      'Snap a photo of a bill or invoice and let AI extract items, amounts, and GST details — no manual entry.',
    icon: ScanText,
    className: 'md:col-span-2 lg:col-span-1',
    accent: 'bg-rose-500/10 text-rose-600',
  },
];

export function ModulesSection() {
  return (
    <section id="features" className="scroll-mt-24 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Core modules</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Everything you need to run and grow
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            A focused toolkit for Indian wholesalers, distributors, and shop owners — from billing to business
            intelligence.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((mod) => (
            <Card
              key={mod.title}
              className={cn(
                'group relative overflow-hidden border-border/70 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/5',
                mod.className,
              )}
            >
              <CardContent className="flex h-full flex-col p-6">
                <div className={cn('mb-4 grid size-12 place-items-center rounded-xl', mod.accent)}>
                  <mod.icon className="size-6" />
                </div>
                <h3 className="text-lg font-semibold tracking-tight">{mod.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{mod.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
