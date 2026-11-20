import { AlertTriangle, TrendingDown, PackageX, UserX, CheckCircle2, TrendingUp, Boxes, BellRing } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const PROBLEMS = [
  {
    icon: AlertTriangle,
    title: 'Manual Accounting Errors',
    desc: 'Misplaced registers and spreadsheet mistakes lead to lost revenue and tax headaches.',
  },
  {
    icon: TrendingDown,
    title: 'Hidden Profit Leaks',
    desc: 'Transportation, packaging, and overhead costs silently eat into your true margins.',
  },
  {
    icon: PackageX,
    title: 'Frequent Stockouts',
    desc: 'Losing sales because you didn’t know which products were running low until it was too late.',
  },
  {
    icon: UserX,
    title: 'Overdue Payments',
    desc: 'Chasing customers for outstanding balances without a clear view of who owes what.',
  },
];

const SOLUTIONS = [
  {
    icon: CheckCircle2,
    title: 'Automated Digital Ledger',
    desc: 'Every sale, purchase, and expense recorded accurately with GST-ready invoicing.',
  },
  {
    icon: TrendingUp,
    title: 'True Profit Tracking',
    desc: 'See real gross and net profit after COGS, transport, and overheads — in ₹, instantly.',
  },
  {
    icon: Boxes,
    title: 'Smart Inventory Alerts',
    desc: 'Reorder-level alerts and stock insights so you never miss a sale to a stockout.',
  },
  {
    icon: BellRing,
    title: 'Receivables at a Glance',
    desc: 'Track party-wise dues and ageing so you collect on time and protect cash flow.',
  },
];

export function ProblemSolutionSection() {
  return (
    <section id="how-it-works" className="scroll-mt-24 border-y border-border/60 bg-muted/20 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">From chaos to clarity</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            BizPilot AI turns the everyday problems of running a trade business into measurable, solvable wins.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          <Card className="border-rose-200/60 bg-rose-50/40 dark:border-rose-900/40 dark:bg-rose-950/10">
            <CardHeader>
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                The old way
              </p>
              <CardTitle className="mt-1 text-xl">Running on guesswork</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {PROBLEMS.map((item) => (
                <div key={item.title} className="flex gap-4">
                  <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                    <item.icon className="size-5" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-emerald-200/60 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/10">
            <CardHeader>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                The BizPilot way
              </p>
              <CardTitle className="mt-1 text-xl">Running with confidence</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {SOLUTIONS.map((item) => (
                <div key={item.title} className="flex gap-4">
                  <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                    <item.icon className="size-5" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
