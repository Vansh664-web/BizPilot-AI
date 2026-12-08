import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FlaskConical, ShieldAlert, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/use-auth';
import { DashboardPage } from '@/pages/dashboard';

/**
 * /demo — public read-only demo workspace.
 *
 * Opens the seeded demo preview with sample Indian trade data, no signup needed.
 * The dashboard reads from the in-memory guest store, so nothing rendered here is
 * real business data and nothing can write to a real workspace.
 */
export function DemoPage() {
  const { isGuest, isGuestModeAvailable, signInAsGuest, signOut, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isGuest || !isGuestModeAvailable) return;
    void signInAsGuest();
  }, [isGuest, isGuestModeAvailable, signInAsGuest]);

  const starting = isLoading || (!isGuest && isGuestModeAvailable);

  if (starting) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background px-6">
        <div className="w-full max-w-sm space-y-4">
          <Skeleton className="mx-auto size-10 rounded-xl" />
          <Skeleton className="mx-auto h-4 w-40" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (!isGuest) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background px-6">
        <Card className="w-full max-w-md p-8 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground">
            <FlaskConical className="size-6" />
          </span>
          <h1 className="mt-4 font-heading text-xl font-semibold tracking-tight">Demo isn&apos;t ready yet</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            The seeded demo workspace is still warming up. Try again in a moment — or create your own workspace in the meantime.
          </p>
          <Button
            className="mt-6 w-full"
            onClick={() => {
              void signOut();
              navigate('/signup', { replace: true });
            }}
          >
            Create your own workspace
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto w-full max-w-[1600px] px-4 py-6 pb-28 sm:px-6 lg:px-8">
        <DemoBanner />
        <DashboardPage />
        <DemoCta onCreateWorkspace={() => { void signOut(); navigate('/signup', { replace: true }); }} />
      </div>
    </div>
  );
}

function DemoBanner() {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/5 p-4 sm:p-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-warning/10 text-warning">
        <ShieldAlert className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-warning">Demo data, not your real business.</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">
          You&apos;re viewing a read-only preview with seeded sample Indian trade data — GST invoices, inventory and receivables from a
          fictional trader. Nothing here is a real business and nothing can be saved.
        </p>
      </div>
    </div>
  );
}

function DemoCta({ onCreateWorkspace }: { onCreateWorkspace: () => void }) {
  return (
    <Card className="mt-6">
      <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold tracking-tight">
            <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary-2">
              <Sparkles className="size-3.5" />
            </span>
            Ready to see your own numbers?</h2>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
            Create your own workspace, connect your business, and let your real data drive the AI insights.
          </p>
        </div>
        <Button className="h-11 shrink-0 text-[14px] font-semibold shadow-lg shadow-primary/25" onClick={onCreateWorkspace}>
          Create your own workspace
          <ArrowRight className="size-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
