import { Link } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function SecurityPage() {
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
            <Lock className="size-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-2">Legal</p>
            <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight sm:text-4xl">Security</h1>
            <p className="mt-2 text-sm text-muted-foreground">Last updated: December 8, 2026</p>
          </div>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-foreground/90">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">How we approach security</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>
                BizPilot AI is built to help Indian businesses manage operations. We use industry-standard practices
                such as encrypted transport (HTTPS) and rely on trusted infrastructure providers for hosting and
                authentication.
              </p>
              <p>
                Access to business data is intended to be limited to authorized users in your workspace, enforced
                through authentication and application/database access rules configured in our stack.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Infrastructure</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Your account credentials and business data are stored in an encrypted, managed cloud database. AI features use a trusted third-party AI provider — only the data needed to answer your request is shared, and it is never used to train shared AI models. We encourage you to use strong passwords and keep devices secure.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Report a vulnerability</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              If you discover a security issue, please email{' '}
              <a className="font-medium text-primary-2 underline-offset-4 hover:underline" href="mailto:support@bizpilot.ai">
                support@bizpilot.ai
              </a>{' '}
              with steps to reproduce. Please do not publicly disclose details until we have had a chance to investigate.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
