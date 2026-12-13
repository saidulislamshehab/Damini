import { useState } from 'react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SplitLines } from '../components/landing/SplitLines';

export function PeerInsightsPage() {
  const [optInPreview, setOptInPreview] = useState(false);

  return (
    <DashboardLayout
      eyebrow="POST-MVP RESEARCH PREVIEW / PEER NETWORK"
      titleLines={[{ text: 'Cross-Household' }, { text: 'Research Preview.', indent: true }]}
      subtitle="Proposed post-MVP capability exploring opt-in, anonymized 1D-CNN embedding comparisons to separate neighborhood outages from single-household drops."
    >
      <section className="sq-ink px-4 py-14 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-10">
          <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--line)] bg-[var(--color-surface)] p-6">
            <div>
              <span className="lab-mono text-[#ff4500]">RESEARCH STATUS: NOT ACTIVE IN MVP</span>
              <h2 className="lab-display m-0 mt-2 text-[clamp(26px,3.2vw,42px)] text-white">
                <SplitLines lines={['Strict Opt-In &', 'Pseudonymization.']} />
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setOptInPreview((p) => !p)}
              className={`cursor-pointer border px-4 py-2.5 font-mono text-xs uppercase tracking-[0.12em] transition-colors ${
                optInPreview
                  ? 'border-[#ff4500] bg-[#ff4500] text-white'
                  : 'border-[var(--line-strong)] bg-transparent text-[#eeece7]'
              }`}
            >
              {optInPreview ? 'Preview Consent: Opted In (Demo)' : 'Preview Consent: Opted Out'}
            </button>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <p className="lab-mono text-[#b8c0a5]">01 / OUTAGE DISTINCTION</p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                Helps verify whether sudden drops coincide with feeder-wide outages—recognizing that
                neighborhood proximity alone does not guarantee shared feeders in Bangladesh.
              </p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <p className="lab-mono text-[#b8c0a5]">02 / 1D-CNN EMBEDDINGS</p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                Proposed precomputed time-series embeddings and cosine similarity indexing to flag
                substituted curves without exposing raw household profiles.
              </p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <p className="lab-mono text-[#ff4500]">03 / NO NEIGHBOR EXPOSURE</p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                Individual consumers will never see or query another household’s meter ID, name, or
                consumption curve—only anonymized group baselines.
              </p>
            </div>
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
