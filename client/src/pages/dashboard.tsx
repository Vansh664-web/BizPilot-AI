import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Download,
  IndianRupee,
  Package,
  ReceiptText,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { SetupChecklist } from '@/components/setup/setup-checklist';
import { SetupDialog } from '@/components/setup/setup-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/sonner';
import { useHealth } from '@/hooks/use-health';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

type Tone = 'primary' | 'success' | 'warning' | 'info';

const KPI_TONES: Record<Tone, string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-amber-600',
  info: 'bg-info/10 text-info',
};

const KPIS: Array<{ label: string; hint: string; icon: LucideIcon; tone: Tone }> = [
  { label: 'Revenue', hint: 'Net of GST', icon: IndianRupee, tone: 'primary' },
  { label: 'Gross profit', hint: 'After COGS', icon: TrendingUp, tone: 'success' },
  { label: 'Receivables', hint: 'Customer dues', icon: ReceiptText, tone: 'warning' },
  { label: 'Stock value', hint: 'At avg. cost', icon: Boxes, tone: 'info' },
];

const AGING_BUCKETS = ['Current', '1–30 days', '31–60 days', '60+ days'];

export function DashboardPage() {
  const { health, state, reload } = useHealth();
  const [setupOpen, setSetupOpen] = useState(false);

  const supabaseReady = health?.services.supabase === 'configured';
  const geminiReady = health?.services.gemini === 'configured';
  const needsSetup = state !== 'live' || !supabaseReady || !geminiReady;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Cash, margin and stock in one place. Numbers populate as soon as your workspace is connected."
        actions={
          <>
            <Tabs defaultValue="30d">
              <TabsList>
                {['7d', '30d', '90d', 'fy'].map((range) => (
                  <TabsTrigger key={range} value={range} className="uppercase">
                    {range}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                toast.info('Exports', { description: 'PDF and Excel exports arrive in Phase 6.' })
              }
            >
              <Download className="size-3.5" />
              Export
            </Button>
          </>
        }
      />

      {needsSetup && (
        <div className="flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4 sm:flex-row sm:items-center">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-warning/15 text-amber-600">
            <Sparkles className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {state === 'offline' ? 'The API is not reachable' : 'Your workspace is not connected yet'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {state === 'offline'
                ? 'Start the API with npm run dev:server, then re-run the checks.'
                : 'Add Supabase and Gemini keys to unlock live numbers, invoicing and AI insights.'}
            </p>
          </div>
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => setSetupOpen(true)}>
            Open setup guide
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPIS.map((kpi) => (
          <KpiCard key={kpi.label} {...kpi} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-[15px]">Revenue, profit & expenses</CardTitle>
              <CardDescription className="mt-1">
                Monthly view. GST is excluded from revenue.
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 text-[10.5px] text-muted-foreground">
              <LegendDot className="bg-chart-1" label="Revenue" />
              <LegendDot className="bg-success" label="Profit" />
              <LegendDot className="bg-chart-3" label="Expenses" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="relative flex h-[248px] items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/20">
              <div className="grid-bg absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
              <div className="relative max-w-[280px] px-4 text-center">
                <div className="mx-auto grid size-10 place-items-center rounded-xl border border-border bg-card shadow-xs">
                  <BarChart3 className="size-5 text-muted-foreground" />
                </div>
                <p className="mt-3 text-sm font-medium">No transactions yet</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                  Your first invoice and purchase will start the revenue, COGS and profit trend here.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() =>
                    toast.info('New invoice', { description: 'The invoice builder ships in Phase 4.' })
                  }
                >
                  Create first invoice
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <SetupChecklist
          state={state}
          health={health}
          onRetry={() => void reload()}
          onOpenSetup={() => setSetupOpen(true)}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-[15px]">Low stock</CardTitle>
              <CardDescription className="mt-1">Reorder before it costs you a sale.</CardDescription>
            </div>
            <Badge variant="warning">0 items</Badge>
          </CardHeader>
          <CardContent className="pt-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Reorder at</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="py-9 text-center">
                    <Package className="mx-auto size-5 text-muted-foreground/50" />
                    <p className="mt-2 text-[12.5px] font-medium">Nothing is running low</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Add products with a reorder level to get alerts here.
                    </p>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-[15px]">Receivables ageing</CardTitle>
              <CardDescription className="mt-1">Outstanding customer balances by age.</CardDescription>
            </div>
            <Badge variant="outline" className="gap-1">
              <Users className="size-3" />
              No data
            </Badge>
          </CardHeader>
          <CardContent className="pt-2">
            <ul className="divide-y divide-border/70">
              {AGING_BUCKETS.map((bucket) => (
                <li key={bucket} className="flex items-center justify-between py-2.5 text-[12.5px]">
                  <span className="text-muted-foreground">{bucket}</span>
                  <span className="num font-medium text-muted-foreground/70">—</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-lg border border-dashed border-border bg-muted/20 p-3 text-center">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Overdue ageing appears as soon as invoices carry a due date.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <SetupDialog
        open={setupOpen}
        onOpenChange={setSetupOpen}
        state={state}
        health={health}
        onRetry={() => void reload()}
      />
    </div>
  );
}

function KpiCard({ label, hint, icon: Icon, tone }: { label: string; hint: string; icon: LucideIcon; tone: Tone }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="num mt-2 text-2xl font-semibold tracking-tight text-muted-foreground/45">—</p>
        </div>
        <div className={cn('grid size-9 shrink-0 place-items-center rounded-lg', KPI_TONES[tone])}>
          <Icon className="size-4" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="truncate text-[11px] text-muted-foreground">{hint}</p>
        <Badge variant="outline" className="shrink-0 text-[9.5px]">
          Awaiting data
        </Badge>
      </div>
    </Card>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('size-1.5 rounded-full', className)} />
      {label}
    </span>
  );
}
