import { PricingSection } from '@/components/landing/pricing';

/**
 * /pricing — standalone pricing page.
 *
 * Renders the same pricing section as the landing page anchor (#pricing), but
 * as a real route so high-intent pricing URLs resolve instead of 404ing.
 */
export function PricingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <PricingSection />
    </div>
  );
}
