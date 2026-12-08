import { Link } from 'react-router-dom';
import { LandingNavbar } from '@/components/landing/navbar';
import { LandingFooter } from '@/components/landing/footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowRight, PackageSearch, Bell, BarChart3 } from 'lucide-react';

export function InventoryWholesalersPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />
      <main>
        <section className="px-6 py-16 lg:py-24">
          <div className="mx-auto max-w-4xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary-2">Inventory management for wholesalers</p>
            <h1 className="mt-3 text-balance text-4xl font-bold tracking-tight sm:text-5xl">
              Keep stock moving without stockouts
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
              Track inventory across products, get low-stock alerts, and plan reorders for your wholesale or distribution
              business.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="rounded-full">
                <Link to="/demo">Try demo <ArrowRight className="ml-2 size-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link to="/signup">Start free trial</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="px-6 pb-16">
          <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
            {[
              { icon: PackageSearch, title: 'Live stock visibility', desc: 'Know what is in stock, what is low, and what needs attention.' },
              { icon: Bell, title: 'Low-stock alerts', desc: 'Get warned before popular items run out and cost you sales.' },
              { icon: BarChart3, title: 'Better purchasing', desc: 'Use sales and stock signals to reorder with more confidence.' },
            ].map((f) => (
              <Card key={f.title} className="border-border/70">
                <CardContent className="pt-6">
                  <f.icon className="size-8 text-primary-2" />
                  <h2 className="mt-4 text-lg font-semibold">{f.title}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
