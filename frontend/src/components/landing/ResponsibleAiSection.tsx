import { ShieldAlert } from 'lucide-react';
import { RESPONSIBLE_AI_DISTINCTIONS } from '../../data/landingData';
import { SplitLines } from './SplitLines';

export function ResponsibleAiSection() {
  return (
    <section
      id="responsible-ai"
      className="sq-sage scroll-mt-24 px-4 py-[clamp(72px,9vw,140px)] sm:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="grid gap-8 border-b border-[var(--line-strong)] pb-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <div className="mb-4 flex items-center gap-2.5">
              <ShieldAlert className="h-4 w-4 text-[#ff4500]" aria-hidden="true" />
              <span className="lab-mono text-[var(--color-fg-dim)]">
                07 / RESPONSIBLE AI &amp; LIMITATIONS
              </span>
            </div>
            <h2 className="lab-display m-0 text-[clamp(36px,6vw,96px)] text-[var(--color-fg)]">
              <SplitLines lines={['Suspicious does not', 'mean proven.']} />
            </h2>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <p className="m-0 text-base font-medium leading-relaxed text-[var(--color-fg)]">
              Damini identifies statistical patterns that deserve attention. It cannot
              independently establish electricity theft, identify any person responsible, or confirm
              the physical cause on your meter line.
            </p>
            <p className="m-0 text-sm leading-relaxed text-[var(--color-fg)]/75">
              Consumption data alone cannot separate every household scenario without physical
              inspection or utility verification—and Damini never infers financial circumstances or
              personal motives.
            </p>
          </div>
        </div>

        <div className="mt-10 divide-y divide-[var(--line)] border-b border-[var(--line-strong)]">
          <div className="hidden grid-cols-12 gap-4 pb-3 md:grid">
            <span className="lab-mono col-span-4 text-[var(--color-fg-dim)]">POSSIBLE CAUSE</span>
            <span className="lab-mono col-span-5 text-[var(--color-fg-dim)]">
              WHAT IT MEANS IN PRACTICE
            </span>
            <span className="lab-mono col-span-3 text-right text-[var(--color-fg-dim)]">
              AI BOUNDARY
            </span>
          </div>

          {RESPONSIBLE_AI_DISTINCTIONS.map((row, idx) => (
            <div
              key={row.category}
              className="grid gap-3 py-6 md:grid-cols-12 md:items-baseline md:gap-4"
            >
              <div className="flex items-baseline gap-3 md:col-span-4">
                <span className="lab-mono text-[#ff4500]">0{idx + 1}</span>
                <h3 className="m-0 font-display text-lg font-semibold tracking-[-0.02em] text-[var(--color-fg)] sm:text-xl">
                  {row.category}
                </h3>
              </div>

              <p className="m-0 text-sm leading-relaxed text-[var(--color-fg)]/80 md:col-span-5">
                {row.meaning}
              </p>

              <div className="md:col-span-3 md:text-right">
                <span className="lab-mono inline-block border border-[var(--line-strong)] bg-[var(--color-surface)] px-3 py-1 text-[10px] text-[var(--color-fg)]">
                  {row.canAiConfirm}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
