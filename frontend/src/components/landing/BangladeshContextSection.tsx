import { BANGLADESH_UTILITIES } from '../../data/landingData';
import { SplitLines } from './SplitLines';
import { MediaShowcaseCard } from './MediaShowcaseCard';

export function BangladeshContextSection() {
  return (
    <section className="sq-mint border-b border-[var(--line)] px-4 py-[clamp(72px,9vw,140px)] sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1440px]">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left editorial column */}
          <div className="space-y-6 lg:col-span-6">
            <p className="lab-mono text-[var(--color-fg-dim)]">08 / BANGLADESH CONTEXT</p>
            <h2 className="lab-display m-0 text-[clamp(34px,4.8vw,72px)] text-[var(--color-fg)]">
              <SplitLines
                lines={['Built around the', 'realities of household', 'electricity in Bangladesh.']}
              />
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-[var(--color-fg-dim)]">
              Residential consumers across Bangladesh experience seasonal cooling peaks, unscheduled
              load shedding, and confusing prepaid or postpaid billing deductions. Damini gives
              ordinary households an independent way to review their own daily kWh history before
              seeking support.
            </p>

            <div className="border-l-2 border-[#ff4500] bg-[var(--color-surface)] p-5">
              <p className="lab-mono text-[#ff4500]">INDEPENDENCE NOTICE</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-fg)]">
                Damini is an independent consumer tool. It has no official partnership, endorsement,
                or live API integration with any electricity distribution organization in Bangladesh.
              </p>
            </div>
          </div>

          {/* Right distribution context grid */}
          <div className="space-y-6 lg:col-span-6">
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8">
              <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
                <span className="lab-mono text-[var(--color-fg-dim)]">
                  RELEVANT DISTRIBUTION CONTEXT
                </span>
                <span className="lab-mono text-[var(--color-fg-dim)]">
                  NO OFFICIAL AFFILIATION
                </span>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {BANGLADESH_UTILITIES.map((u) => (
                  <div
                    key={u.abbr}
                    className="border border-[var(--line)] bg-[var(--color-base)] p-4 transition-colors hover:border-[var(--line-strong)]"
                  >
                    <p className="font-display text-lg font-bold tracking-[-0.02em] text-[var(--color-fg)]">
                      {u.abbr}
                    </p>
                    <p className="mt-1 text-xs leading-snug text-[var(--color-fg-dim)]">{u.name}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Staggered Bangladesh & Grid Photography Showcase */}
        <div className="mt-14 grid gap-10 md:grid-cols-12 md:items-start">
          <div className="md:col-span-7">
            <MediaShowcaseCard
              src="/assets/dhaka-city.jpg"
              alt="Residential and commercial buildings in Dhaka, Bangladesh"
              title="Urban & Residential Households"
              meta="DHAKA & REGIONAL DISTRIBUTION CONTEXT"
              pills={['DESCO', 'DPDC', 'NESCO']}
              cursorLabel="LEARN MORE"
              aspectClass="aspect-[16/10]"
              href="#faq"
            />
          </div>
          <div className="md:col-span-5 md:mt-14">
            <MediaShowcaseCard
              src="/assets/grid-pylon.jpg"
              alt="High-voltage power transmission tower supporting regional electricity distribution"
              title="Grid & Outage Awareness"
              meta="DISTINGUISHING LOAD SHEDDING FROM ANOMALIES"
              pills={['BPDB', 'BREB', 'WZPDCL']}
              cursorLabel="READ FAQ"
              aspectClass="aspect-[4/3]"
              href="#faq"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
