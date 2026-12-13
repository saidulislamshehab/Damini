import { PROCESS_STEPS } from '../../data/landingData';
import { SplitLines } from './SplitLines';
import { MediaShowcaseCard } from './MediaShowcaseCard';

export function ProcessSection() {
  return (
    <section
      id="how-it-works"
      className="sq-sage scroll-mt-24 px-4 py-[clamp(72px,9vw,140px)] sm:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col justify-between gap-6 border-b border-[var(--line-strong)] pb-10 lg:flex-row lg:items-end">
          <div>
            <p className="lab-mono mb-3 text-[var(--color-fg-dim)]">03 / HOW IT WORKS</p>
            <h2 className="lab-display m-0 text-[clamp(34px,5.4vw,82px)] text-[var(--color-fg)]">
              <SplitLines lines={['Four steps from CSV', 'to clear answers.']} />
            </h2>
          </div>
          <p className="max-w-md text-base leading-relaxed text-[var(--color-fg)]/80">
            Designed so any household consumer can inspect daily meter records without statistical
            or machine-learning expertise.
          </p>
        </div>

        <div className="divide-y divide-[var(--line)]">
          {PROCESS_STEPS.map((item) => (
            <div
              key={item.step}
              className="group grid items-center gap-6 py-9 transition-colors duration-300 hover:bg-[var(--color-surface)]/70 sm:px-4 md:grid-cols-12"
            >
              <div className="flex items-baseline gap-4 md:col-span-3">
                <span className="font-display text-[clamp(44px,4.5vw,68px)] font-bold leading-none tracking-[-0.05em] text-[var(--color-fg)] transition-colors duration-300 group-hover:text-[#ff4500]">
                  {item.step}
                </span>
                <span className="lab-mono text-[var(--color-fg-dim)]">{item.tag}</span>
              </div>

              <div className="space-y-2 md:col-span-7">
                <h3 className="m-0 font-display text-2xl font-semibold tracking-[-0.03em] text-[var(--color-fg)] sm:text-3xl">
                  {item.title}
                </h3>
                <p className="m-0 max-w-xl text-base leading-relaxed text-[var(--color-fg)]/80">
                  {item.description}
                </p>
              </div>

              <div className="hidden justify-end md:col-span-2 md:flex">
                <span className="lab-mono border border-[var(--line-strong)] px-3 py-1.5 text-[var(--color-fg)] transition-colors duration-300 group-hover:border-[#ff4500] group-hover:bg-[#ff4500] group-hover:text-white">
                  STEP {item.step}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Staggered 3-card Squared Media style visual showcase */}
        <div className="mt-14 grid gap-10 pt-4 md:grid-cols-12 md:items-start">
            <div className="md:col-span-6">
              <MediaShowcaseCard
                src="/assets/smart-meter.jpg"
                alt="Digital household electricity meter recording daily kWh consumption"
                title="Household Meter Verification"
                meta="STANDARDIZED DAILY KWH EXPORT"
                pills={['CSV Format', 'Completeness Check']}
                cursorLabel="VIEW SAMPLE"
                aspectClass="aspect-[16/10]"
                href="#showcase"
              />
            </div>
              <div className="md:col-span-6 md:mt-16">
                <MediaShowcaseCard
                  src="/assets/electrician-check.jpg"
                  alt="Electrical technician performing safe panel inspection"
                  title="Safe Physical Verification"
                  meta="ACTIONABLE NON-ACCUSATORY GUIDANCE"
                  pills={['Meter LCD Check', 'Utility Review']}
                  cursorLabel="GUIDANCE"
                  aspectClass="aspect-[16/10]"
                  href="#responsible-ai"
                />
              </div>
              <div className="md:col-span-8 md:col-start-3">
                <MediaShowcaseCard
                  src="/assets/power-lines.jpg"
                  alt="Overhead electricity distribution power lines at dusk"
                  title="Distribution Line & Outage Context"
                  meta="DISTINGUISHING LOAD SHEDDING FROM ANOMALIES"
                  pills={['Outage Bands', 'Vacation Context']}
                  cursorLabel="EXPLORE"
                  aspectClass="aspect-[16/9]"
                  href="#responsible-ai"
                />
              </div>
            </div>
          </div>
        </section>
        );
}
