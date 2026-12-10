import { Link } from 'react-router-dom';
import { ArrowRight, TrendingUp, TrendingDown, Sparkles, Activity, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const TRUST = ['No credit card', 'GST-ready invoices', 'Your data stays yours'];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden pb-20 pt-14 lg:pb-28 lg:pt-20">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-background to-background" />
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-2 lg:gap-10">
        <div className="flex flex-col items-start gap-6">
          <Badge
            variant="outline"
            className="animate-fade-slide-up stagger-1 rounded-full border-primary/25 bg-primary/10 px-3.5 py-1.5 text-[12.5px] font-medium text-primary-2"
          >
            <Sparkles className="mr-1.5 size-3.5" />
            AI-Powered Business OS for Indian Trade
          </Badge>

          <h1 className="animate-fade-slide-up stagger-2 text-balance text-display text-foreground">
            Run your shop, stock, billing and profit from one{' '}
            <span className="gradient-text">AI-powered dashboard</span>
          </h1>

          <p className="animate-fade-slide-up stagger-3 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            BizPilot AI helps Indian shop owners, wholesalers and manufacturers replace registers and
            Excel sheets with GST-ready billing, inventory alerts, receivables tracking and clear
            profit reports.
          </p>

          <div className="animate-fade-slide-up stagger-4 flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row">
            <Button size="lg" className="rounded-full px-7" asChild>
              <Link to="/demo">
                Open free demo <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="rounded-full px-7" asChild>
              <Link to="/signup">Create free account</Link>
            </Button>
          </div>

          <ul className="animate-fade-slide-up stagger-5 flex flex-wrap gap-x-5 gap-y-2">
            {TRUST.map((item) => (
              <li key={item} className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                <Check className="size-3.5 text-success" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="animate-scale-in stagger-3 relative mx-auto w-full max-w-[540px] lg:ml-auto lg:max-w-none">
          <div className="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-tr from-primary/20 via-primary-2/10 to-accent-rose/10 blur-2xl" />
          <Card className="overflow-hidden bg-card/95">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border/60 bg-muted/30 px-4 py-3">
              <div>
                <CardTitle className="text-[13px] font-medium text-muted-foreground">
                  Business overview
                </CardTitle>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Sample dashboard using demo data</p>
              </div>
              <Badge variant="outline" className="bg-background text-[10px]">
                Demo data
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4 p-4">
              <div className="grid gap-2.5 sm:grid-cols-3">
                <MetricCard label="Net Profit" value="₹1,44,000" trend="+12.5%" positive icon={TrendingUp} />
                <MetricCard label="Revenue" value="₹8,88,000" trend="+8.2%" positive icon={TrendingUp} />
                <MetricCard label="Expenses" value="₹1,03,000" trend="-2.1%" positive icon={TrendingDown} />
              </div>

              <div className="grid gap-2.5 sm:grid-cols-[1.1fr_1fr]">
                <div className="rounded-lg border border-border/70 bg-background/70 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[13px] font-medium">Business health score</span>
                    <Activity className="size-4 text-primary-2" />
                  </div>
                  <div className="flex items-end gap-2">
                    <span className="num text-4xl font-bold tracking-tight">93</span>
                    <span className="mb-1 text-xs font-medium text-muted-foreground">/ 100</span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-success"
                      style={{ width: '93%' }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] font-medium text-success">Healthy · Up 6 pts this month</p>
                </div>

                <div className="relative overflow-hidden rounded-lg border border-accent-rose/25 bg-accent-rose-soft p-4">
                  <div className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-accent-rose/15 blur-2xl" />
                  <div className="mb-2 flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-md bg-accent-rose/15 text-accent-rose-hover">
                      <Sparkles className="size-3.5" />
                    </span>
                    <span className="text-[13px] font-semibold text-accent-rose-hover">AI insight</span>
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-foreground/90">
                    Your <span className="font-medium">Basmati Rice (5kg)</span> stock is running low.
                    Reorder 20 units to avoid a projected{' '}
                    <span className="font-medium text-warning">₹15,000</span> loss in weekend sales.
                  </p>
                  <button
                    type="button"
                    className="mt-3 text-[11px] font-medium text-accent-rose-hover underline-offset-4 hover:underline"
                  >
                    View recommendation →
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function MetricCard({
  label,
  value,
  trend,
  positive,
  icon: Icon,
}: {
  label: string;
  value: string;
  trend: string;
  positive: boolean;
  icon: typeof TrendingUp;
}) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        <Icon className={`size-3.5 ${positive ? 'text-success' : 'text-destructive'}`} />
      </div>
      <p className="num mt-1.5 text-base font-semibold tracking-tight">{value}</p>
      <p className={`mt-0.5 text-[10.5px] font-medium ${positive ? 'text-success' : 'text-destructive'}`}>
        {trend} vs last month
      </p>
    </div>
  );
}
