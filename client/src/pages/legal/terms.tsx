import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function TermsPage() {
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
            <FileText className="size-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-2">Legal</p>
            <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight sm:text-4xl">Terms of Service</h1>
            <p className="mt-2 text-sm text-muted-foreground">Last updated: December 8, 2026</p>
          </div>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-foreground/90">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Acceptance</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              By accessing or using BizPilot AI (“the Service”), you agree to these Terms. If you use the Service on
              behalf of a business, you confirm you have authority to bind that business.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Use of the Service</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-muted-foreground">
              <p>You may use BizPilot AI to manage business records, invoices, inventory, and related workflows.</p>
              <p>
                You are responsible for the accuracy of data you enter and for keeping your account credentials secure.
                Do not misuse the Service, attempt unauthorized access, or use it for unlawful purposes.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Data and content</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              You retain ownership of the business data you submit. You grant us permission to process that data as
              needed to provide the Service (including storage via our infrastructure providers and AI features you
              invoke). See our Privacy Policy for details.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Availability and changes</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              We may update, suspend, or discontinue features. We aim for reliability but do not guarantee uninterrupted
              service. We may update these Terms; continued use after changes means you accept the revised Terms.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contact</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Questions about these Terms:{' '}
              <a className="font-medium text-primary-2 underline-offset-4 hover:underline" href="mailto:support@bizpilot.ai">
                support@bizpilot.ai
              </a>
              .
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
