import { PricingSection } from '@/components/landing/pricing';
import { LandingNavbar } from '@/components/landing/navbar';
import { LandingFooter } from '@/components/landing/footer';

/**
 * /pricing — standalone pricing page.
 *
 * Renders the same pricing section as the landing page anchor (#pricing), but
 * as a real route with the site chrome so high-intent pricing URLs resolve
 * instead of 404ing.
 */
export function PricingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <LandingNavbar />
      <main className="pt-6">
        <PricingSection asPage />
      </main>
      <LandingFooter />
    </div>
  );
}
