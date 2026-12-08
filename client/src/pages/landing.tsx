import { LandingNavbar } from '@/components/landing/navbar';
import { HeroSection } from '@/components/landing/hero';
import { ProblemSolutionSection } from '@/components/landing/problem-solution';
import { ModulesSection } from '@/components/landing/modules';
import { WhoItsForSection } from '@/components/landing/audience';
import { PricingSection } from '@/components/landing/pricing';
import { TestimonialsSection } from '@/components/landing/testimonials';
import { SecuritySection } from '@/components/landing/security';
import { FaqSection } from '@/components/landing/faq';
import { FinalCtaSection } from '@/components/landing/final-cta';
import { LandingFooter } from '@/components/landing/footer';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />
      <main>
        <HeroSection />
        <ProblemSolutionSection />
        <ModulesSection />
        <WhoItsForSection />
        <PricingSection />
        <TestimonialsSection />
        <SecuritySection />
        <FaqSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}
