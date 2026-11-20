import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Plan = {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  popular?: boolean;
};

const PLANS: Plan[] = [
  {
    name: 'Free',
    price: '₹0',
    period: '/mo',
    description: 'Get started with the essentials.',
    features: ['Basic dashboard', 'Up to 50 records', 'Single user', 'Email support'],
    cta: 'Start Free',
  },
  {
    name: 'Starter',
    price: '₹299',
    period: '/mo',
    description: 'For growing shops and traders.',
    features: [
      'Full inventory management',
      'Sales & expense tracking',
      'GST-ready invoices',
      'Low-stock alerts',
      'Up to 2,000 records',
    ],
    cta: 'Choose Starter',
  },
  {
    name: 'Professional',
    price: '₹699',
    period: '/mo',
    description: 'AI-powered insights for serious growth.',
    features: [
      'Everything in Starter',
      'Full AI Assistant & Chatbot',
      'What-If Simulator',
      'OCR Invoice Scanner',
      'PDF & Excel reports',
      'Priority support',
    ],
    cta: 'Choose Professional',
    popular: true,
  },
  {
    name: 'Business',
    price: '₹1,499',
    period: '/mo',
    description: 'For teams and multi-counter operations.',
    features: [
      'Everything in Professional',
      'Multi-user access & roles',
      'Advanced forecasting',
      'Party & receivables ageing',
      'Unlimited records',
      'Dedicated onboarding',
    ],
    cta: 'Contact Sales',
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="scroll-mt-24 border-y border-border/60 bg-muted/20 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Pricing</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Simple, transparent pricing in INR</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Start free, upgrade as you grow. No hidden fees — built for Indian businesses.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => (
            <Card
              key={plan.name}
              className={cn(
                'relative flex flex-col border-border/70',
                plan.popular && 'border-primary shadow-lg shadow-primary/10 ring-1 ring-primary/20',
              )}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="rounded-full px-3 py-1 text-xs font-semibold shadow-sm">Most Popular</Badge>
                </div>
              )}
              <CardHeader className={cn('pb-4', plan.popular && 'pt-8')}>
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="num text-3xl font-bold tracking-tight">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">{plan.period}</span>
                </div>
                <CardDescription className="mt-1">{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                      <span className="text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="pt-2">
                <Button
                  className="w-full"
                  variant={plan.popular ? 'default' : 'outline'}
                  asChild
                >
                  <Link to={plan.name === 'Business' ? '/signup' : '/signup'}>{plan.cta}</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
