import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Cycle = 'monthly' | 'yearly';

type Plan = {
  name: string;
  monthly: number;
  annual: number | null;
  description: string;
  features: string[];
  cta: string;
  popular?: boolean;
};

const PLANS: Plan[] = [
  {
    name: 'Free',
    monthly: 0,
    annual: null,
    description: 'Explore the product with sample data.',
    features: ['Up to 50 records', 'Sample dashboard & reports', 'Single user', 'Email support'],
    cta: 'Start free',
  },
  {
    name: 'Starter',
    monthly: 299,
    annual: 2999,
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
    monthly: 699,
    annual: 6999,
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
    monthly: 1499,
    annual: 14999,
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
    cta: 'Contact sales',
  },
];

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Per-month figure for the selected cycle, and the billing note under it. */
function priceFor(plan: Plan, cycle: Cycle): { headline: string; period: string; note: string } {
  if (plan.monthly === 0 || plan.annual === null) {
    return { headline: '₹0', period: '/mo', note: 'Free forever' };
  }
  if (cycle === 'monthly') {
    return { headline: inr(plan.monthly), period: '/mo', note: `or ${inr(plan.annual)}/year` };
  }
  const saved = plan.monthly * 12 - plan.annual;
  return {
    headline: inr(Math.round(plan.annual / 12)),
    period: '/mo',
    note: `billed ${inr(plan.annual)}/yr · save ${inr(saved)}`,
  };
}

export function PricingSection({ asPage = false }: { asPage?: boolean }) {
  const [cycle, setCycle] = useState<Cycle>('monthly');
  const Heading = asPage ? 'h1' : 'h2';

  return (
    <section
      id="pricing"
      className="scroll-mt-24 border-y border-border/60 bg-muted/20 py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-eyebrow">Pricing</p>
          <Heading className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Simple, transparent pricing in INR
          </Heading>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">
            Start free, upgrade as you grow. No hidden fees, cancel anytime.
          </p>

          <div className="mt-7 inline-flex items-center rounded-full border border-border bg-card p-1 shadow-[var(--elevation-1)]">
            {(['monthly', 'yearly'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setCycle(option)}
                aria-pressed={cycle === option}
                className={cn(
                  'rounded-full px-4 py-1.5 text-[13px] font-medium capitalize transition-colors',
                  cycle === option
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {option === 'monthly' ? 'Monthly' : 'Yearly'}
                {option === 'yearly' && (
                  <span
                    className={cn(
                      'ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                      cycle === 'yearly' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-success/15 text-success',
                    )}
                  >
                    −17%
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => {
            const price = priceFor(plan, cycle);
            return (
              <Card
                key={plan.name}
                className={cn(
                  'relative flex flex-col',
                  plan.popular && 'border-primary/50 bg-gradient-to-b from-primary/[0.07] to-card ring-1 ring-primary/20',
                )}
              >
                {plan.popular && (
                  <div className="absolute right-4 top-4 z-10">
                    <Badge className="rounded-full px-2.5 py-1 text-[10px] font-semibold">
                      <Sparkles className="mr-1 size-3" />
                      Recommended
                    </Badge>
                  </div>
                )}
                <CardHeader className="pb-4">
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="num font-heading text-3xl font-bold tracking-tight">{price.headline}</span>
                    <span className="text-sm text-muted-foreground">{price.period}</span>
                  </div>
                  <p className="mt-1 text-[11.5px] font-medium text-muted-foreground">{price.note}</p>
                  <CardDescription className="mt-1.5 text-[13px]">{plan.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <ul className="space-y-2.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-[13px]">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-success" />
                        <span className="text-muted-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter className="border-0 pt-2">
                  <Button
                    className="w-full"
                    variant={plan.popular ? 'default' : 'outline'}
                    asChild
                  >
                    <Link to="/signup">{plan.cta}</Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          All plans include ₹ INR formatting, GST-ready invoices and data export. Prices exclude 18% GST.
        </p>
      </div>
    </section>
  );
}
