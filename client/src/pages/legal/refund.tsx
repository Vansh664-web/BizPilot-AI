import { Link } from 'react-router-dom';
import { ArrowLeft, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function RefundPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-14">
        <Button variant="ghost" size="sm" asChild className="mb-6 -ml-2">
          <Link to="/">
            <ArrowLeft className="size-4" /> Back to home
          </Link>
        </Button>

        <div className="mb-8 flex items-start gap-3">
          <span className="mt-1 grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary-2">
            <Receipt className="size-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-2">Legal</p>
            <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight sm:text-4xl">Refund Policy</h1>
            <p className="mt-2 text-sm text-muted-foreground">Last updated: December 8, 2026</p>
          </div>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-foreground/90">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Paid plans</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>
                If BizPilot AI offers paid plans, billing terms (including trial periods, renewals, and cancellation)
                will be shown at checkout or in your account settings at the time of purchase.
              </p>
              <p>
                Unless required by law or stated otherwise in an offer, fees for subscription periods already started
                are generally non-refundable. We may, at our discretion, issue refunds in limited cases (for example,
                duplicate charges).
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Requests</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              For billing or refund questions, contact{' '}
              <a className="font-medium text-primary-2 underline-offset-4 hover:underline" href="mailto:support@bizpilot.ai">
                support@bizpilot.ai
              </a>{' '}
              with your account email and payment reference.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
