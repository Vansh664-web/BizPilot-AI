import { Link } from 'react-router-dom';
import { ArrowRight, TrendingUp, TrendingDown, Sparkles, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-20 pb-24 lg:pt-32 lg:pb-32">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-background to-background" />
      <div className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-2 lg:gap-8">
        <div className="flex flex-col items-start gap-6">
          <Badge
            variant="outline"
            className="rounded-full border-accent-rose/30 bg-accent-rose-soft px-4 py-1.5 text-sm font-medium text-accent-rose-hover"
          >
            <Sparkles className="mr-1.5 size-3.5 text-accent-rose" />
            AI-Powered Business OS for Indian Trade
          </Badge>
          <h1 className="text-balance text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl lg:leading-[1.1]">
            Run your shop, stock, billing and profit from one{' '}
            <span className="bg-gradient-to-r from-primary-2 to-accent-rose bg-clip-text text-transparent">
              AI-powered dashboard
            </span>
          </h1>
          <p className="max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl">
            BizPilot AI helps Indian shop owners, wholesalers and manufacturers replace registers and Excel sheets with
            GST-ready billing, inventory alerts, receivables tracking and clear profit reports.
          </p>
          <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:flex-wrap">
            <Button size="lg" className="h-12 px-8 text-base" asChild>
              <Link to="/demo">
                Open Free Demo <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="h-12 px-8 text-base" asChild>
              <Link to="/signup">
                Create Free Account <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            No credit card required. Set up your workspace in 2 minutes. Built for Indian trade businesses using ₹, GST
            and party-wise dues.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[540px] lg:ml-auto lg:max-w-none">
          <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-tr from-primary/20 via-primary-2/10 to-accent-rose/10 blur-2xl" />
          <Card className="overflow-hidden border-border/70 bg-card/95 shadow-2xl backdrop-blur">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border/60 bg-muted/30 px-5 py-4">
              <div>
                <CardTitle className="text-sm font-medium text-muted-foreground">Business Overview</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">Sample dashboard using demo data</p>
              </div>
              <Badge variant="outline" className="bg-background">
                Demo data
              </Badge>
            </CardHeader>
            <CardContent className="space-y-5 p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <MetricCard label="Net Profit" value="₹1,24,500" trend="+12.5%" positive icon={TrendingUp} />
                <MetricCard label="Revenue" value="₹8,42,000" trend="+8.2%" positive icon={TrendingUp} />
                <MetricCard label="Expenses" value="₹2,15,300" trend="-2.1%" positive icon={TrendingDown} />
              </div>

              <div className="grid gap-3 sm:grid-cols-[1.1fr_1fr]">
                <div className="rounded-xl border border-border/70 bg-background/70 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-medium">Business Health Score</span>
                    <Activity className="size-4 text-primary-2" />
                  </div>
                  <div className="flex items-end gap-3">
                    <span className="num text-4xl font-bold tracking-tight">78</span>
                    <span className="mb-1 text-sm font-medium text-muted-foreground">/ 100</span>
                  </div>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-success"
                      style={{ width: '78%' }}
                    />
                  </div>
                  <p className="mt-2 text-xs font-medium text-success">
                    Healthy · Up 4 pts this month
                  </p>
                </div>

                <div className="relative overflow-hidden rounded-xl border border-accent-rose/25 bg-accent-rose-soft p-4">
                  <div className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-accent-rose/15 blur-2xl" />
                  <div className="mb-2 flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-md bg-accent-rose/15 text-accent-rose-hover">
                      <Sparkles className="size-3.5" />
                    </span>
                    <span className="text-sm font-semibold text-accent-rose-hover">AI Insight</span>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    Your <span className="font-medium">Basmati Rice (5kg)</span> stock is running low. Reorder 20 units
                    to avoid a projected{' '}
                    <span className="font-medium text-warning">₹15,000</span> loss in weekend
                    sales.
                  </p>
                  <button
                    type="button"
                    className="mt-3 text-xs font-medium text-accent-rose-hover underline-offset-4 hover:underline"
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
    <div className="rounded-xl border border-border/70 bg-background/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <Icon className={`size-3.5 ${positive ? 'text-success' : 'text-destructive'}`} />
      </div>
      <p className="num mt-1.5 text-lg font-semibold tracking-tight">{value}</p>
      <p className={`mt-0.5 text-[11px] font-medium ${positive ? 'text-success' : 'text-destructive'}`}>
        {trend} vs last month
      </p>
    </div>
  );
}
