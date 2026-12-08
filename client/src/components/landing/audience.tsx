import { Store, Truck, Factory, Boxes, type LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type Audience = {
  title: string;
  description: string;
  icon: LucideIcon;
  accent: string;
};

const AUDIENCES: Audience[] = [
  {
    title: 'Kirana and retail shops',
    description: 'Daily billing, stock, cash and customer dues — without registers or Excel.',
    icon: Store,
    accent: 'bg-primary/10 text-primary-2',
  },
  {
    title: 'Wholesalers and distributors',
    description: 'Bulk sales, party-wise outstanding and reorder planning across godowns.',
    icon: Truck,
    accent: 'bg-primary-2/10 text-primary-2',
  },
  {
    title: 'Small manufacturers',
    description: 'Raw material costs, production expenses and true product margins.',
    icon: Factory,
    accent: 'bg-success/10 text-success',
  },
  {
    title: 'Hardware, textiles, FMCG, pharma and auto parts traders',
    description: 'Category-ready inventory, GST invoicing and margin tracking.',
    icon: Boxes,
    accent: 'bg-accent-rose-soft text-accent-rose-hover',
  },
];

export function WhoItsForSection() {
  return (
    <section id="who-its-for" className="scroll-mt-24 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-2">Built for Indian trade</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Who this is for</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            BizPilot is built for businesses that sell, stock and move physical goods every day.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIENCES.map((item) => (
            <Card key={item.title} className="h-full border-border/70 hover:border-primary-2/25">
              <CardContent className="p-6">
                <div className={cn('mb-4 grid size-11 place-items-center rounded-xl', item.accent)}>
                  <item.icon className="size-5" />
                </div>
                <h3 className="font-heading text-base font-semibold leading-snug tracking-tight">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
