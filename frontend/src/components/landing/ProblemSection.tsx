import { PROBLEM_ITEMS } from '../../data/landingData';
import { useScrollReveal } from '../../hooks/useScrollReveal';
import { HighlightMarker } from './SplitLines';
import { MediaShowcaseCard } from './MediaShowcaseCard';

export function ProblemSection() {
  const { ref, isVisible } = useScrollReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      className="sq-mint px-4 py-[clamp(72px,9vw,140px)] sm:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px]">
        <div
          className={`reveal-up ml-auto max-w-[1100px] text-right ${
            isVisible ? 'is-visible' : ''
          }`}
        >
          <p className="lab-mono mb-4 text-[var(--color-fg-dim)]">01 / THE PROBLEM</p>
          <h2 className="m-0 font-display text-[clamp(30px,5vw,74px)] font-medium leading-[1.04] tracking-[-0.055em] text-[var(--color-fg)]">
            Your electricity bill tells you what you paid.{' '}
            <HighlightMarker>But does it tell you why?</HighlightMarker>
          </h2>
        </div>

        <div className="mt-14 grid gap-10 border-t border-[var(--line)] pt-12 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
              <MediaShowcaseCard
                src="/assets/electrical-panel.jpg"
                alt="Residential electrical circuit breaker panel and distribution wiring"
                title="Beyond Lump-Sum Totals"
                meta="MONTHLY BILL VS. DAILY CONSUMPTION"
                pills={['Daily kWh', 'Pattern Context']}
                cursorLabel="EXPLORE"
                aspectClass="aspect-[16/10]"
                href="#ai-explanations"
              />
              <MediaShowcaseCard
                src="/assets/home-living.jpg"
                alt="Illuminated residential neighborhood apartments at night"
                title="Evening Household Demand"
                meta="SEASONAL & DAILY VARIATION"
                pills={['Night Loads', 'Appliance Shifts']}
                cursorLabel="INSPECT"
                aspectClass="aspect-[16/9]"
                href="#showcase"
              />
            </div>
          </div>

          <div className="divide-y divide-[var(--line)] border-b border-[var(--line)] lg:col-span-7">
            {PROBLEM_ITEMS.map((item, idx) => (
              <div
                key={item.number}
                className={`reveal-up grid gap-4 py-8 first:pt-0 sm:grid-cols-12 sm:items-start ${
                  isVisible ? 'is-visible' : ''
                }`}
                style={{ transitionDelay: `${idx * 100}ms` }}
              >
                <div className="sm:col-span-2">
                  <span className="font-display text-3xl font-bold tracking-[-0.04em] text-[#ff4500]">
                    {item.number}
                  </span>
                </div>
                <div className="space-y-2 sm:col-span-7">
                  <h3 className="m-0 font-display text-2xl font-semibold tracking-[-0.03em] text-[var(--color-fg)]">
                    {item.title}
                  </h3>
                  <p className="m-0 text-base leading-relaxed text-[var(--color-fg-dim)]">
                    {item.description}
                  </p>
                </div>
                <div className="sm:col-span-3 sm:text-right">
                  <span className="lab-mono block text-[var(--color-fg-dim)]">
                    {item.metricLabel}
                  </span>
                  <span className="mt-1 inline-block text-sm font-semibold text-[var(--color-fg)]">
                    {item.metricValue}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
