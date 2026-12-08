import { Link } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function PrivacyPage() {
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
            <Shield className="size-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-2">Legal</p>
            <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
            <p className="mt-2 text-sm text-muted-foreground">Last updated: December 8, 2026</p>
          </div>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-foreground/90">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">What business data we collect</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>
                BizPilot AI helps you run your business. Depending on how you use the app, we may process data you enter
                or upload, such as:
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Business profile details (business name, contact details you provide).</li>
                <li>Sales, purchases, invoices, customers, suppliers, products, inventory, expenses, and related notes you create in the workspace.</li>
                <li>Files you upload (for example, documents or invoice/receipt images when using OCR or document features).</li>
                <li>Usage and diagnostic information needed to operate the service (e.g. timestamps, feature usage events) in line with our service providers’ practices.</li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">How Supabase/Auth data is stored</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>
                We use <span className="font-medium text-foreground">Supabase</span> for authentication and data storage
                infrastructure. Your account credentials and authentication sessions are managed through Supabase Auth.
                Business data you save in BizPilot is stored in Supabase-hosted databases (typically Postgres) under our
                project configuration, with access controlled by row-level security and application rules where
                applicable.
              </p>
              <p>
                Data is transmitted over HTTPS. We rely on Supabase’s infrastructure and security practices; you can
                review Supabase’s own documentation for details on their platform.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Whether data is used for AI processing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>
                Some features (such as AI insights, assistant chat, or smart suggestions) may send relevant, limited
                portions of your workspace data to AI providers (for example, Google Gemini) to generate responses. We
                do this only to provide the features you use.
              </p>
              <p>
                We do not sell your business data. How AI providers process data is governed by their terms and policies;
                we aim to minimize what is sent and use it only for the requested feature.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Whether invoice images/OCR data are stored</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>
                When you use OCR or upload invoice/receipt images, those files and any extracted text (OCR results) may
                be stored in our systems (via Supabase storage/database as configured) so you can review, edit, and keep
                records in your workspace.
              </p>
              <p>
                If you delete records or request deletion (see below), we will remove associated stored data from active
                systems within a reasonable period, subject to legal or operational backup retention where required.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">How users can delete their data</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>You can delete certain data directly in the app (for example, removing records you no longer need).</p>
              <p>
                To request full account/workspace deletion or help deleting specific data, contact us at the support
                email below. We will verify your request and respond within a reasonable timeframe.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contact (support/security)</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              <p>
                For privacy, security, or data deletion requests, email:{' '}
                <a className="font-medium text-primary-2 underline-offset-4 hover:underline" href="mailto:support@bizpilot.ai">
                  support@bizpilot.ai
                </a>
                .
              </p>
              <p className="mt-2">
                If you believe you found a security issue, please include enough detail for us to reproduce it and avoid
                sharing sensitive data in your initial message.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
