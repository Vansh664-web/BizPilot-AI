import { BadgeCheck, Quote } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

const ITEMS = [
  {
    quote:
      'We moved from notebooks to BizPilot and finally know which items sell best and who still owes us money. We went from 3 missed reorders a week to zero.',
    metric: '3 missed reorders a week → 0',
    name: 'Rajesh Kumar',
    role: 'Kirana store owner, Pune',
    initials: 'RK',
    avatarClass: 'bg-primary/15 text-primary-2 ring-primary/25',
  },
  {
    quote:
      'Stock alerts and simple profit numbers helped us reorder on time and stop guessing margins. We recovered ₹1.4 lakh in overdue payments in the first 60 days.',
    metric: '₹1.4 lakh overdue recovered in 60 days',
    name: 'Amit Shah',
    role: 'Wholesale distributor, Ahmedabad',
    initials: 'AS',
    avatarClass: 'bg-accent-rose/15 text-accent-rose-hover ring-accent-rose/25',
  },
];

export function TestimonialsSection() {
  return (
    <section className="px-6 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-2">Trust</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Built for busy business owners</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Early feedback from traders who want clarity without complexity.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {ITEMS.map((item) => (
            <Card key={item.name} className="border-border/70">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <span
                    className={`grid size-11 shrink-0 place-items-center rounded-full text-sm font-bold ring-1 ${item.avatarClass}`}
                    aria-hidden="true"
                  >
                    {item.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-sm font-semibold">{item.name}</p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-medium text-success">
                        <BadgeCheck className="size-3" /> Verified user
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{item.role}</p>
                  </div>
                </div>

                <Quote className="mt-5 size-6 text-primary-2/60" />
                <p className="mt-2 text-sm leading-relaxed text-foreground/90">“{item.quote}”</p>

                <p className="mt-4 inline-flex rounded-full border border-success/25 bg-success/10 px-3 py-1 text-[11px] font-semibold text-success">
                  {item.metric}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
