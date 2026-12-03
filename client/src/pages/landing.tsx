import { useState } from 'react';
import { LandingNavbar } from '@/components/landing/navbar';
import { HeroSection } from '@/components/landing/hero';
import { ProblemSolutionSection } from '@/components/landing/problem-solution';
import { ModulesSection } from '@/components/landing/modules';
import { PricingSection } from '@/components/landing/pricing';
import { FaqSection } from '@/components/landing/faq';
import { LandingFooter } from '@/components/landing/footer';
import { SetupChecklist } from '@/components/setup/setup-checklist';
import { SetupDialog } from '@/components/setup/setup-dialog';
import { useHealth } from '@/hooks/use-health';

function WorkspaceSetupSection() {
  const { health, state, reload } = useHealth();
  const [open, setOpen] = useState(false);

  return (
    <section className="px-6 pb-12">
      <div className="mx-auto max-w-2xl">
        <SetupChecklist
          state={state}
          health={health}
          onRetry={() => void reload()}
          onOpenSetup={() => setOpen(true)}
        />
        <SetupDialog
          open={open}
          onOpenChange={setOpen}
          state={state}
          health={health}
          onRetry={() => void reload()}
        />
      </div>
    </section>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />
      <main>
        <HeroSection />
        {import.meta.env.DEV ? <WorkspaceSetupSection /> : null}
        <ProblemSolutionSection />
        <ModulesSection />
        <PricingSection />
        <FaqSection />
      </main>
      <LandingFooter />
    </div>
  );
}
