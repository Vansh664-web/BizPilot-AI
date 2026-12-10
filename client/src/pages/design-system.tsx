import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Boxes,
  Check,
  Layers,
  Palette,
  Sparkles,
  Timer,
  Type as TypeIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCard } from '@/components/ui/stat-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';

/* -------------------------------------------------------------------------
 * Living design-system page. Every primitive and token is rendered here so
 * pages have one visual contract instead of drifting page by page.
 * ---------------------------------------------------------------------- */

const SURFACES: Array<[string, string]> = [
  ['--background', 'Canvas'],
  ['--surface-1', 'Surface 1'],
  ['--surface-2', 'Surface 2'],
  ['--surface-3', 'Surface 3'],
  ['--border', 'Border'],
  ['--border-strong', 'Border strong'],
];

const BRAND: Array<[string, string]> = [
  ['--primary', 'Primary'],
  ['--primary-2', 'Primary 2'],
  ['--primary-3', 'Primary 3'],
  ['--accent-rose', 'Neon rose'],
  ['--accent-rose-hover', 'Rose hover'],
];

const SEMANTIC: Array<[string, string]> = [
  ['--success', 'Success'],
  ['--warning', 'Warning'],
  ['--info', 'Info'],
  ['--destructive', 'Destructive'],
  ['--text-secondary', 'Text secondary'],
  ['--muted-foreground', 'Text muted'],
];

const CHARTS: Array<[string, string]> = [
  ['--chart-1', 'Chart 1 · cyan'],
  ['--chart-2', 'Chart 2 · emerald'],
  ['--chart-3', 'Chart 3 · violet'],
  ['--chart-4', 'Chart 4 · amber'],
  ['--chart-5', 'Chart 5 · rose'],
  ['--chart-6', 'Chart 6 · slate'],
];

const RADII = [
  ['rounded-sm', '6px'],
  ['rounded-md', '8px'],
  ['rounded-lg', '12px'],
  ['rounded-xl', '16px'],
  ['rounded-2xl', '20px'],
  ['rounded-3xl', '24px'],
];

const MOTION = [
  ['--duration-fast', '150 ms', 'Hover, press, colour'],
  ['--duration-base', '220 ms', 'Cards, tabs, popovers'],
  ['--duration-slow', '320 ms', 'Page and hero entrances'],
  ['--ease-out', 'expo-out', 'Default ease for UI'],
  ['--ease-in-out', 'smooth', 'Loops and pulses'],
];

function useTokenValue(token: string): string {
  const [value, setValue] = useState('');
  useEffect(() => {
    setValue(getComputedStyle(document.documentElement).getPropertyValue(token).trim());
  }, [token]);
  return value;
}

function Swatch({ token, label }: { token: string; label: string }) {
  const value = useTokenValue(token);
  return (
    <div className="rounded-lg border border-border bg-surface-1 p-2.5">
      <div
        className="h-14 rounded-md border border-border-subtle"
        style={{ background: `var(${token})` }}
      />
      <p className="mt-2.5 text-xs font-medium">{label}</p>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <code className="truncate font-mono text-[10px] text-muted-foreground">{token}</code>
        <code className="shrink-0 font-mono text-[10px] text-muted-foreground/70">{value || '—'}</code>
      </div>
    </div>
  );
}

function SwatchGrid({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.map(([token, label]) => (
        <Swatch key={token} token={token} label={label} />
      ))}
    </div>
  );
}

export function DesignSystemPage() {
  const [motionKey, setMotionKey] = useState(0);

  return (
    <div className="min-h-dvh bg-background pb-24">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-[11px] font-bold text-primary-foreground">
              BP
            </span>
            <span className="text-sm font-semibold tracking-tight">BizPilot AI</span>
            <Badge variant="outline" className="hidden sm:inline-flex">Design System</Badge>
          </Link>
          <nav className="flex items-center gap-1 text-xs text-muted-foreground">
            <Link to="/" className="rounded-md px-2.5 py-1.5 hover:bg-surface-hover hover:text-foreground">
              <ArrowLeft className="mr-1 inline size-3.5" /> Home
            </Link>
            <Link to="/demo" className="rounded-md px-2.5 py-1.5 hover:bg-surface-hover hover:text-foreground">
              Live demo
            </Link>
            <Badge variant="success" dot className="ml-1 hidden sm:inline-flex">v1.0</Badge>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-16 px-6 pt-14">
        <div className="max-w-3xl">
          <p className="text-eyebrow">Foundations · locked dark theme</p>
          <h1 className="mt-2 text-display">
            One contract for <span className="gradient-text">18 pages</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-body-muted">
            Jet Black · Cerulean · Neon Rose. Tokens are the source of truth: pages compose
            primitives, primitives consume tokens, and nothing invents a new radius, shadow or hex.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Badge variant="info" dot>WCAG AA targets</Badge>
            <Badge variant="outline">Dark only</Badge>
            <Badge variant="outline">Reduced-motion safe</Badge>
            <Badge variant="outline">Tabular numerics</Badge>
          </div>
        </div>

        <NewSection
          id="color"
          icon={<Palette className="size-4" />}
          eyebrow="01 · Colour"
          title="Surfaces, brand, semantics"
          description="60% neutral canvas, 30% surfaces, 10% accent. Semantic colours are reserved for state — never for decoration."
        >
          <div className="space-y-6">
            <div>
              <p className="mb-2.5 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Surface ladder</p>
              <SwatchGrid items={SURFACES} />
            </div>
            <div>
              <p className="mb-2.5 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Brand</p>
              <SwatchGrid items={BRAND} />
            </div>
            <div>
              <p className="mb-2.5 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Semantic</p>
              <SwatchGrid items={SEMANTIC} />
            </div>
            <div>
              <p className="mb-2.5 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Chart palette</p>
              <SwatchGrid items={CHARTS} />
            </div>
          </div>
        </NewSection>

        <NewSection
          id="type"
          icon={<TypeIcon className="size-4" />}
          eyebrow="02 · Typography"
          title="Plus Jakarta display, Inter body"
          description="One heading family and one body family. Numbers always use tabular figures so columns do not jump."
        >
          <Card>
            <CardContent className="space-y-7 p-6 sm:p-8">
              <Spec label=".text-display" meta="clamp 32–52px / 1.05">
                <p className="text-display">Business clarity, daily.</p>
              </Spec>
              <Spec label=".text-title" meta="clamp 22–28px / 1.2">
                <p className="text-title">Receivables ageing</p>
              </Spec>
              <Spec label="Heading / h3" meta="18px / 1.2 / 600">
                <p className="font-heading text-lg font-semibold tracking-tight">Top products this month</p>
              </Spec>
              <Spec label="Body" meta="14px / 1.65">
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  Know your true profit after COGS, transport and overheads. Every figure is
                  calculated from your own ledger, not a sample.
                </p>
              </Spec>
              <Spec label=".text-eyebrow" meta="11px / 0.16em / uppercase">
                <p className="text-eyebrow">Workspace · Overview</p>
              </Spec>
              <Spec label="Metric / .num" meta="tabular figures">
                <p className="num font-heading text-3xl font-bold tracking-tight">₹8,88,000</p>
              </Spec>
            </CardContent>
          </Card>
        </NewSection>

        <NewSection
          id="radius"
          icon={<Layers className="size-4" />}
          eyebrow="03 · Radius & elevation"
          title="A monotonic ladder, four elevations"
          description="Cards use 16px, controls 12px, menus 8–12px. Elevation 2 is the default card; 3 and 4 are for overlays and hover."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm">Radius ladder</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-4">
                {RADII.map(([cls, px]) => (
                  <div key={cls} className="flex flex-col items-center gap-2">
                    <div className={`size-16 border border-border-strong bg-surface-2 ${cls}`} />
                    <code className="font-mono text-[10px] text-muted-foreground">{cls}</code>
                    <span className="text-[10px] text-muted-foreground/60">{px}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Elevation ladder</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="grid h-20 place-items-center rounded-lg border border-border bg-surface-1"
                    style={{ boxShadow: `var(--elevation-${n})` }}
                  >
                    <code className="font-mono text-[10px] text-muted-foreground">--elevation-{n}</code>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </NewSection>

        <NewSection
          id="motion"
          icon={<Timer className="size-4" />}
          eyebrow="04 · Motion"
          title="Three durations, two easings"
          description="Motion explains state, never decorates it. Everything collapses to 0.01 ms under prefers-reduced-motion."
        >
          <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
            <Card>
              <CardHeader><CardTitle className="text-sm">Motion tokens</CardTitle></CardHeader>
              <CardContent className="space-y-1 p-0">
                {MOTION.map(([token, value, use]) => (
                  <div key={token} className="flex items-center justify-between gap-4 border-b border-border/60 px-6 py-3 last:border-0">
                    <code className="font-mono text-[11px] text-primary-2">{token}</code>
                    <span className="text-xs text-muted-foreground">{use}</span>
                    <span className="num text-xs font-medium">{value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Live check</CardTitle>
                <CardDescription>fade-slide-up · 320 ms · expo-out</CardDescription>
              </CardHeader>
              <CardContent>
                <div key={motionKey} className="animate-fade-slide-up rounded-lg border border-primary/25 bg-primary/5 p-5">
                  <div className="flex items-center gap-3">
                    <div className="grid size-9 place-items-center rounded-lg bg-primary/15 text-primary-2">
                      <Sparkles className="size-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Insight ready</p>
                      <p className="text-xs text-muted-foreground">Restock rice before Friday.</p>
                    </div>
                  </div>
                </div>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setMotionKey((k) => k + 1)}>
                  Replay motion
                </Button>
              </CardContent>
            </Card>
          </div>
        </NewSection>

        <NewSection
          id="buttons"
          icon={<Boxes className="size-4" />}
          eyebrow="05 · Actions"
          title="Buttons"
          description="One primary action per view. Solid variants ripple; ghost and link stay quiet. Press scales to 0.98, never hover-grows."
        >
          <Card>
            <CardContent className="space-y-6 p-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="destructive">Destructive</Button>
                <Button variant="link">Link</Button>
                <Button disabled>Disabled</Button>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Button size="sm">Small</Button>
                <Button>Default</Button>
                <Button size="lg">Large</Button>
                <Button size="icon" aria-label="Confirm"><Check className="size-4" /></Button>
                <Button variant="outline" size="icon" aria-label="Toast" onClick={() => toast.success('Payment recorded', { description: '₹12,500 added to receivables.' })}>
                  <Sparkles className="size-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Badge>Default</Badge>
                <Badge variant="secondary">Secondary</Badge>
                <Badge variant="outline">Outline</Badge>
                <Badge variant="success" dot>Healthy</Badge>
                <Badge variant="warning" dot>Low stock</Badge>
                <Badge variant="danger" dot>Overdue</Badge>
                <Badge variant="info" dot>Info</Badge>
              </div>
            </CardContent>
          </Card>
        </NewSection>

        <NewSection
          id="forms"
          icon={<TypeIcon className="size-4" />}
          eyebrow="06 · Forms"
          title="Fields and selects"
          description="Height 40px, 12px radius, 3px focus ring. Invalid states use the destructive token, never a new red."
        >
          <Card>
            <CardContent className="grid gap-5 p-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="ds-business">Business name</Label>
                <Input id="ds-business" placeholder="Sharma Traders" />
                <p className="text-[11px] text-muted-foreground">Shown on invoices and reports.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ds-gst">GSTIN</Label>
                <Input id="ds-gst" placeholder="27AABCU9603R1ZW" aria-invalid />
                <p className="text-[11px] text-destructive">GSTIN must be 15 characters.</p>
              </div>
              <div className="space-y-2">
                <Label>Business type</Label>
                <Select defaultValue="wholesale">
                  <SelectTrigger aria-label="Business type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="wholesale">Wholesale</SelectItem>
                    <SelectItem value="retail">Retail</SelectItem>
                    <SelectItem value="distribution">Distribution</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ds-disabled">Locked field</Label>
                <Input id="ds-disabled" defaultValue="Jet Black (locked)" disabled />
                <p className="text-[11px] text-muted-foreground">Theme is locked to the dark brand.</p>
              </div>
            </CardContent>
          </Card>
        </NewSection>

        <NewSection
          id="surfaces"
          icon={<Layers className="size-4" />}
          eyebrow="07 · Surfaces"
          title="Cards, stats, tables, states"
          description="Static cards do not move. Only KPI and feature cards opt into the 2px hover lift."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Revenue" value="₹8.88L" sub="+8.2% vs last month" />
            <StatCard label="Net profit" value="₹1.44L" sub="16.19% margin" colorClass="text-success" bgClass="from-success/20 to-success/5" />
            <StatCard label="Receivables" value="₹2.57L" sub="₹15.8k overdue" colorClass="text-warning" bgClass="from-warning/20 to-warning/5" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Static card</CardTitle>
                <CardDescription>Default surface. No hover movement.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Dense tables and dashboards stay still so scanning does not jitter.
              </CardContent>
            </Card>
            <Card interactive>
              <CardHeader>
                <CardTitle>Interactive card</CardTitle>
                <CardDescription>Opt-in lift for KPI and feature cards.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Lifts 2px, raises elevation, and tints the border on hover.
              </CardContent>
            </Card>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm">Tabs</CardTitle></CardHeader>
              <CardContent>
                <Tabs defaultValue="overview">
                  <TabsList>
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="activity">Activity</TabsTrigger>
                    <TabsTrigger value="alerts">Alerts</TabsTrigger>
                  </TabsList>
                  <TabsContent value="overview" className="text-sm text-muted-foreground">
                    Revenue is up 8.2% and 96% of receivables are collected.
                  </TabsContent>
                  <TabsContent value="activity" className="text-sm text-muted-foreground">
                    Three invoices were recorded today.
                  </TabsContent>
                  <TabsContent value="alerts" className="text-sm text-muted-foreground">
                    Two SKUs are below their reorder point.
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Empty & loading</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <EmptyState
                  title="No invoices yet"
                  description="Create your first GST invoice and it will appear here."
                  action={<Button size="sm">Create invoice</Button>}
                  className="py-8"
                />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader><CardTitle className="text-sm">Table</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Invoice</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    ['INV-1042', 'Sharma Traders', '₹24,500', 'Paid'],
                    ['INV-1041', 'Kaveri Distributors', '₹18,200', 'Pending'],
                    ['INV-1040', 'Mehta Stores', '₹9,750', 'Overdue'],
                  ].map(([id, customer, amount, status]) => (
                    <TableRow key={id}>
                      <TableCell className="num font-medium">{id}</TableCell>
                      <TableCell>{customer}</TableCell>
                      <TableCell className="num text-right">{amount}</TableCell>
                      <TableCell>
                        <Badge variant={status === 'Paid' ? 'success' : status === 'Pending' ? 'warning' : 'danger'} dot>
                          {status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Open dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Record a payment</DialogTitle>
                  <DialogDescription>
                    This demo dialog uses the same surface, radius and focus ring as production.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-2">
                  <Label htmlFor="ds-amount">Amount</Label>
                  <Input id="ds-amount" placeholder="₹12,500" />
                </div>
                <DialogFooter>
                  <Button variant="outline">Cancel</Button>
                  <Button onClick={() => toast.success('Payment recorded')}>Save payment</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <span className="text-xs text-muted-foreground">Dialog = 16px radius · 3px focus ring · backdrop blur</span>
          </div>
        </NewSection>

        <Card className="border-primary/20 bg-primary/[0.04]">
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">The contract</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tokens only · no raw hex · radius from the ladder · shadows from elevation ·
                motion from the ladder · charts from the categorical palette.
              </p>
            </div>
            <Button asChild>
              <Link to="/demo">See it in the product</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function NewSection({
  id,
  icon,
  eyebrow,
  title,
  description,
  children,
}: {
  id: string;
  icon: ReactNode;
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 space-y-5">
      <div className="max-w-2xl">
        <div className="flex items-center gap-2 text-primary-2">
          {icon}
          <p className="text-eyebrow">{eyebrow}</p>
        </div>
        <h2 className="mt-1.5 text-title">{title}</h2>
        {description ? (
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Spec({ label, meta, children }: { label: string; meta: string; children: ReactNode }) {
  return (
    <div className="space-y-2 border-b border-border/60 pb-6 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-baseline gap-3">
        <code className="font-mono text-[11px] text-primary-2">{label}</code>
        <span className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground/70">{meta}</span>
      </div>
      {children}
    </div>
  );
}
