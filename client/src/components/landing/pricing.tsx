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
  priceNote: string;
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
    priceNote: 'Free forever',
    description: 'Demo entry plan with sample data and reports.',
    features: ['Up to 50 records', 'Sample dashboard & reports', 'Single user', 'Email support'],
    cta: 'Start Free',
  },
  {
    name: 'Starter',
    price: '₹299',
    period: '/mo',
    priceNote: 'or ₹2,999/year',
    description: 'Best for small shop owners.',
    features: [
      '1 business, 1 user',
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
    priceNote: 'or ₹6,999/year',
    description: 'Best for AI, OCR and reporting.',
    features: [
      'Everything in Starter',
      'Full AI Assistant & Chatbot',
      'OCR Invoice Scanner',
      'What-If Simulator',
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
    priceNote: 'or ₹14,999/year',
    description: 'For teams and multi-counter operations.',
    features: [
      'Everything in Professional',
      'Dedicated onboarding',
      'Multi-user access & roles',
      'Advanced forecasting',
      'Party & receivables ageing',
      'Unlimited records',
      'Priority WhatsApp support',
    ],
    cta: 'Contact Sales',
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="scroll-mt-24 border-y border-border/60 bg-muted/20 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-2">Pricing</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Simple, transparent pricing in INR</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Start free, upgrade as you grow. Monthly or annual billing in INR — no hidden fees.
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
                <div className="absolute right-4 top-4 z-10">
                  <Badge className="rounded-full px-3 py-1 text-xs font-semibold shadow-sm">Recommended</Badge>
                </div>
              )}
              <CardHeader className="pb-4">
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="num text-3xl font-bold tracking-tight">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">{plan.period}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-muted-foreground">{plan.priceNote}</p>
                <CardDescription className="mt-1">{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" />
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
