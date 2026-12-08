import { Link } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Receipt } from 'lucide-react';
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
            <p className="mt-2 text-sm text-muted-foreground">Last updated: December 9, 2026</p>
          </div>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-foreground/90">
          <Card className="border-success/30 bg-success/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BadgeCheck className="size-4 text-success" /> 7-day money-back guarantee
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-muted-foreground">
              <p className="font-medium text-foreground/90">
                If BizPilot AI does not work as described within 7 days of your first paid plan, email us and we
                will refund that first payment in full.
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>Applies to the first paid monthly or annual subscription on your account.</li>
                <li>No lengthy forms — send your account email and payment reference to{' '}
                  <a className="font-medium text-primary-2 underline-offset-4 hover:underline" href="mailto:support@bizpilot.ai">
                    support@bizpilot.ai
                  </a>.
                </li>
                <li>We respond within 2 business days and process approved refunds to the original payment method,
                  usually within 5–7 business days.
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Renewals and cancellation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>
                You can cancel any time from Settings or by emailing support. After cancellation, your workspace stays
                active until the end of the period you already paid for and does not renew automatically.
              </p>
              <p>
                The 7-day guarantee covers the first paid period only. Later renewal periods are non-refundable once
                started, except for duplicate or incorrect charges, or where required by law.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Duplicate or incorrect charges</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              If you were charged twice, charged after cancelling, or charged an incorrect amount, contact us with the
              payment reference and we will investigate and refund any confirmed error in full.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">How to request a refund</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Email{' '}
              <a className="font-medium text-primary-2 underline-offset-4 hover:underline" href="mailto:support@bizpilot.ai">
                support@bizpilot.ai
              </a>{' '}
              from your account email with your payment reference and a short note about what did not work. We will
              confirm the outcome within 2 business days.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
