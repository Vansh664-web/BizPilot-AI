import { LandingNavbar } from '@/components/landing/navbar';
import { HeroSection } from '@/components/landing/hero';
import { ProblemSolutionSection } from '@/components/landing/problem-solution';
import { ModulesSection } from '@/components/landing/modules';
import { PricingSection } from '@/components/landing/pricing';
import { FaqSection } from '@/components/landing/faq';
import { LandingFooter } from '@/components/landing/footer';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />
      <main>
        <HeroSection />
        <ProblemSolutionSection />
        <ModulesSection />
        <PricingSection />
        <FaqSection />
      </main>
      <LandingFooter />
    </div>
  );
}
