import { ArrowLeft, CheckCircle2, ChevronRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/ui/sonner';
import { MODULES } from '@/lib/modules';

export function ModulePlaceholder({ moduleKey }: { moduleKey: keyof typeof MODULES }) {
  const module = MODULES[moduleKey];
  const Icon = module.icon;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module"
        title={module.title}
        description={module.description}
        actions={
          <>
            <Badge variant="warning">{module.phase}</Badge>
            <Button variant="outline" size="sm" asChild>
              <Link to="/app/dashboard">
                <ArrowLeft className="size-3.5" />
                Dashboard
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-gradient-to-br from-primary/5 via-card to-card p-6">
            <div className="flex items-start gap-4">
              <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-card text-primary-2 shadow-xs">
                <Icon className="size-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold">Queued for {module.phase}</h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                  The route, layout and design tokens are ready. The database, ledger rules and RLS
                  policies this module needs are already in place.
                </p>
              </div>
            </div>
          </div>

          <CardContent className="p-6">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              What ships here
            </p>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {module.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-[12.5px] leading-relaxed">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
                  <span className="text-muted-foreground">{feature}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-[15px]">Build status</CardTitle>
              <CardDescription>What is already verified underneath.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <StatusRow label="Shell & navigation" value="Ready" tone="success" />
              <StatusRow label="Design tokens" value="Ready" tone="success" />
              <StatusRow label="Database schema" value="Verified" tone="success" />
              <StatusRow label="RLS policies" value="Verified" tone="success" />
              <StatusRow label={module.title} value={module.phase} tone="warning" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  Money, stock and GST math runs on the server. This screen will read aggregated
                  values — never raw tables — once the API routes land.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-3 w-full justify-between text-muted-foreground"
                onClick={() =>
                  toast.info(module.title, {
                    description: `Planned for ${module.phase}. The shell is fully navigable already.`,
                  })
                }
              >
                Follow this module
                <ChevronRight className="size-3.5" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatusRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'success' | 'warning';
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 text-[12.5px] last:border-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <Badge variant={tone === 'success' ? 'success' : 'warning'} className="text-[10px]">
        {value}
      </Badge>
    </div>
  );
}
