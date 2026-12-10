import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function FinalCtaSection() {
  return (
    <section className="px-6 py-20 lg:py-28">
      <div className="relative mx-auto max-w-4xl overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.09] via-card to-accent-rose/[0.06] px-6 py-14 text-center sm:px-12">
        <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 size-48 rounded-full bg-accent-rose/10 blur-3xl" />

        <p className="text-eyebrow">
          <Sparkles className="mr-1 inline size-3.5" />
          Get started
        </p>
        <h2 className="mx-auto mt-2 max-w-2xl font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          Ready to run your business with clarity?
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
          Try the demo with sample data, or create a free account and start adding your real numbers in
          minutes.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="rounded-full px-8">
            <Link to="/demo">
              Open free demo <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full px-8">
            <Link to="/signup">Create free account</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
