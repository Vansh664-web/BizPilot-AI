import { Card, CardContent } from '@/components/ui/card';
import { Quote } from 'lucide-react';

const ITEMS = [
  {
    quote:
      'We moved from notebooks to BizPilot and finally know which items sell best and who still owes us money.',
    name: 'Rajesh Kumar',
    role: 'Kirana store owner, Pune',
  },
  {
    quote: 'Stock alerts and simple profit numbers helped us reorder on time and stop guessing margins.',
    name: 'Amit Shah',
    role: 'Wholesale distributor, Ahmedabad',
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
                <Quote className="size-8 text-primary-2/60" />
                <p className="mt-4 text-sm leading-relaxed text-foreground/90">“{item.quote}”</p>
                <p className="mt-4 text-sm font-semibold">{item.name}</p>
                <p className="text-xs text-muted-foreground">{item.role}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
