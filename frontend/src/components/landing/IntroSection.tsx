import { ArrowRight } from 'lucide-react';
import { PLATFORM_CAPABILITIES } from '../../data/landingData';
import { SquaredButton } from './SquaredButton';
import { SplitLines } from './SplitLines';
import { MediaShowcaseCard } from './MediaShowcaseCard';

export function IntroSection() {
  return (
    <section id="platform" className="scroll-mt-24">
      <div className="sq-flame px-4 py-[clamp(72px,9vw,136px)] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px]">
          <p className="lab-mono mb-5 text-[var(--color-fg-dim)]">02 / INTRODUCING DAMINI</p>
          <h2 className="lab-display m-0 max-w-[1220px] text-[clamp(36px,6.8vw,120px)] text-white">
            <SplitLines lines={['Meet a smarter way', 'to understand electricity', 'consumption.']} />
          </h2>
        </div>
      </div>

      <div className="sq-ink px-4 py-[clamp(72px,9vw,132px)] sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12 lg:items-start">
          <div className="space-y-8 lg:col-span-5">
            <div className="space-y-5">
              <p className="lab-mono text-[#ff4500]">CONSUMER-FIRST XAI PIPELINE</p>
              <p className="text-[clamp(20px,2vw,28px)] font-medium leading-[1.35] tracking-[-0.02em] text-[var(--color-fg)]">
                Damini analyzes historical daily electricity consumption, identifies statistically
                suspicious patterns, and explains why those intervals were flagged.
              </p>
              <p className="text-base leading-relaxed text-[var(--color-fg-dim)]">
                Built around XGBoost anomaly detection and SHAP TreeExplainer attribution, the
                platform turns raw daily kWh records into transparent, consumer-readable reports.
              </p>
              <div className="pt-2">
                <SquaredButton href="#ai-explanations" variant="flame">
                  <span>See Explainable AI in Action</span>
                  <ArrowRight className="h-4 w-4" />
                </SquaredButton>
              </div>
            </div>
          </div>

          <div className="space-y-10 lg:col-span-7 lg:pl-8">
            <div className="border-t border-[var(--line)]">
              {PLATFORM_CAPABILITIES.map((cap, idx) => (
                <div key={cap.name} className="sq-menu-row">
                  <span className="lab-mono text-[#ff4500]">0{idx + 1}</span>
                  <span className="text-[17px] font-medium text-[var(--color-fg)] sm:text-[19px]">
                    {cap.name}
                  </span>
                  <span className="sq-menu__leader hidden sm:block" aria-hidden="true" />
                  <span className="lab-mono ml-auto shrink-0 text-[var(--color-fg-dim)]">
                    {cap.tag}
                  </span>
                </div>
              ))}
            </div>

            <MediaShowcaseCard
              src="/assets/substation-grid.jpg"
              alt="Electrical transformer substation supporting neighborhood power delivery"
              title="From Grid Delivery to Household Meter"
              meta="TIME-SERIES TRANSPARENCY"
              pills={['XGBoost', 'SHAP TreeExplainer']}
              cursorLabel="PREVIEW"
              aspectClass="aspect-[16/9]"
              href="#showcase"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
