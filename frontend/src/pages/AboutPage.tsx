import { ArrowLeft, ArrowRight } from 'lucide-react';
import { HeroInteractiveText } from '../components/landing/HeroInteractiveText';
import { SplitLines } from '../components/landing/SplitLines';
import { SquaredButton } from '../components/landing/SquaredButton';
import { MediaShowcaseCard } from '../components/landing/MediaShowcaseCard';

const MODEL_SPECS = [
  { label: 'Core Classifier', value: 'Tuned XGBClassifier (xgboost 3.4.1)' },
  { label: 'Explainability Engine', value: 'SHAP TreeExplainer (shap 0.52.0)' },
  { label: 'Feature Engineering', value: '603 features (15 global + 588 weekly windows)' },
  { label: 'Research Training Cohort', value: '42,372 daily smart-meter series (1,034 days)' },
  { label: '5-Fold CV ROC-AUC (Notebook)', value: '0.8485 ± 0.0029 (8.53% positive prevalence)' },
  { label: 'Input Normalization', value: 'MinMaxScaler + 99.5th percentile capping' },
] as const;

const TEAM_MEMBERS = [
  {
    name: 'Erin',
    role: 'AI / ML Engineer',
    scope: 'notebooks/, src/ (data_loader, features, train, evaluate, inference)',
  },
  {
    name: 'Fahmid',
    role: 'AI / ML & Research Lead',
    scope: 'Project initiation, XGBoost + SHAP research, and model evaluation',
  },
  {
    name: 'Shehab',
    role: 'Frontend Developer',
    scope: 'frontend/ UI architecture, Recharts timeline, and consumer UX',
  },
  {
    name: 'Turja',
    role: 'Backend Developer',
    scope: 'backend/ FastAPI REST API, validation, and model orchestration',
  },
  {
    name: 'Md Tanjimul Islam (Tanjim)',
    role: 'Documentation & Integration',
    scope: 'docs/, API contracts, testing standards, and integration QA',
  },
] as const;

export function AboutPage() {
  return (
    <>
      {/* Editorial Hero */}
      <section className="sq-hero-bg px-4 pb-16 pt-32 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12 lg:items-end">
          <div className="space-y-6 lg:col-span-7">
            <div className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 bg-[#ff4500]" aria-hidden="true" />
              <span className="lab-mono text-[var(--color-fg-dim)]">
                ABOUT DAMINI &amp; ML ARCHITECTURE
              </span>
            </div>

            <h1 className="lab-display m-0 text-[clamp(36px,5.8vw,90px)] text-[var(--color-fg)]">
              <HeroInteractiveText
                immediate
                lines={[
                  { text: 'Explainable AI' },
                  { text: 'built for', indent: true },
                  { text: 'consumer trust.' },
                ]}
              />
            </h1>

            <p className="max-w-2xl text-lg leading-relaxed text-[var(--color-fg)]/82">
              Damini bridges machine learning research and everyday household utility transparency in
              Bangladesh—turning daily meter readings into clear, non-accusatory explanations.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <SquaredButton href="/#showcase" variant="flame">
                <span>Try Interactive Preview</span>
                <ArrowRight className="h-4 w-4" />
              </SquaredButton>
              <SquaredButton href="/" variant="outline">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Home</span>
              </SquaredButton>
            </div>
          </div>

          <div className="lg:col-span-5">
            <MediaShowcaseCard
              src="/assets/dhaka-city.jpg"
              alt="Residential buildings in Dhaka, Bangladesh"
              title="Household-First Design"
              meta="BANGLADESH CONSUMER CONTEXT"
              pills={['DESCO', 'DPDC', 'BPDB']}
              cursorLabel="EXPLORE"
              aspectClass="aspect-[4/3]"
              href="/#showcase"
            />
          </div>
        </div>
      </section>

      {/* ML Pipeline Details */}
      <section className="sq-mint px-4 py-[clamp(72px,9vw,130px)] sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <p className="lab-mono text-[var(--color-fg-dim)]">01 / THE ML PIPELINE</p>
            <h2 className="lab-display m-0 text-[clamp(32px,4.5vw,66px)] text-[var(--color-fg)]">
              <SplitLines lines={['How the', 'XGBoost + SHAP', 'model works.']} />
            </h2>
            <p className="text-base leading-relaxed text-[var(--color-fg-dim)]">
              Consumers can provide daily consumption via <strong>Manual CSV Upload</strong> or{' '}
              <strong>Automatic Meter Fetch</strong>. Our underlying research pipeline evaluates
              each household’s time series across 15 global statistics (such as{' '}
              <code className="font-mono">pct_drop</code>,{' '}
              <code className="font-mono">zero_days</code>,{' '}
              <code className="font-mono">max_zero_streak</code>, and{' '}
              <code className="font-mono">cv_usage</code>) alongside weekly rolling windows, then
              maps SHAP <code className="font-mono">TreeExplainer</code> values into plain-language
              drivers.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="border-t border-[var(--line)]">
              {MODEL_SPECS.map((item) => (
                <div key={item.label} className="sq-menu-row">
                  <span className="font-display text-base font-semibold text-[var(--color-fg)] sm:text-lg">
                    {item.label}
                  </span>
                  <span className="sq-menu__leader hidden sm:block" aria-hidden="true" />
                  <span className="lab-mono ml-auto text-right text-[var(--color-fg-dim)]">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Scientific Limitations */}
      <section className="sq-ink px-4 py-[clamp(72px,9vw,130px)] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-12">
          <div className="border-b border-[var(--line)] pb-10">
            <p className="lab-mono mb-3 text-[#ff4500]">02 / SCIENTIFIC TRANSPARENCY</p>
            <h2 className="lab-display m-0 max-w-4xl text-[clamp(32px,4.8vw,72px)] text-[var(--color-fg)]">
              <SplitLines lines={['Honest model', 'boundaries & scope.']} />
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-7">
              <p className="lab-mono text-[#ff4500]">DROP DETECTION VS. HIGH BILL SPIKES</p>
              <h3 className="mt-3 font-display text-2xl font-semibold text-white">
                Why direction matters in kWh analysis
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                The trained XGBClassifier primarily identifies consumption underreporting and drop
                patterns (<code className="text-white">pct_drop</code>,{' '}
                <code className="text-white">low_usage_days</code>). Unexpected upward spikes
                (high monthly bills) are surfaced via descriptive baseline comparison rather than
                claiming the classifier detects downstream tapping.
              </p>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-7">
              <p className="lab-mono text-[#b8c0a5]">UNCALIBRATED SCORES &amp; WINDOWING</p>
              <h3 className="mt-3 font-display text-2xl font-semibold text-white">
                Active research &amp; calibration safeguards
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                Class weighting (<code className="text-white">scale_pos_weight ≈ 10.72</code>)
                shifts raw classifier probabilities upward, so Damini avoids displaying uncalibrated
                confidence percentages. Adapting the 1,034-day research window to 30–90 day
                household CSV exports is part of ongoing modularization in <code className="text-white">src/</code>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="sq-sage px-4 py-[clamp(72px,9vw,130px)] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-10 border-b border-[var(--line-strong)] pb-8">
            <p className="lab-mono mb-3 text-[var(--color-fg-dim)]">03 / PROJECT TEAM</p>
            <h2 className="lab-display m-0 text-[clamp(32px,4.8vw,72px)] text-[var(--color-fg)]">
              <SplitLines lines={['Multidisciplinary', 'engineering team.']} />
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {TEAM_MEMBERS.map((member) => (
              <div
                key={member.name}
                className="border border-[var(--line-strong)] bg-[var(--color-surface)] p-7"
              >
                <span className="lab-mono text-[#ff4500]">{member.role}</span>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[var(--color-fg)]">
                  {member.name}
                </h3>
                <p className="mt-2 text-sm text-[var(--color-fg)]/80">{member.scope}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
