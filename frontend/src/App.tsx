import { useSmoothScroll } from './hooks/useSmoothScroll';
import { Navbar } from './components/landing/Navbar';
import { HeroSection } from './components/landing/HeroSection';
import { ContextMarquee } from './components/landing/ContextMarquee';
import { ProblemSection } from './components/landing/ProblemSection';
import { IntroSection } from './components/landing/IntroSection';
import { ProcessSection } from './components/landing/ProcessSection';
import { ExplainableAiSection } from './components/landing/ExplainableAiSection';
import { DashboardShowcaseSection } from './components/landing/DashboardShowcaseSection';
import { FeaturesSection } from './components/landing/FeaturesSection';
import { ResponsibleAiSection } from './components/landing/ResponsibleAiSection';
import { BangladeshContextSection } from './components/landing/BangladeshContextSection';
import { FaqSection } from './components/landing/FaqSection';
import { FinalCtaSection } from './components/landing/FinalCtaSection';
import { Footer } from './components/landing/Footer';

export function App() {
  useSmoothScroll();

  return (
    <div className="min-h-screen overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-[#182113] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <Navbar />

      <main id="main">
        <HeroSection />
        <ContextMarquee />
        <ProblemSection />
        <IntroSection />
        <ProcessSection />
        <ExplainableAiSection />
        <DashboardShowcaseSection />
        <FeaturesSection />
        <ResponsibleAiSection />
        <BangladeshContextSection />
        <FaqSection />
        <FinalCtaSection />
      </main>

      <Footer />
    </div>
  );
}

export default App;
