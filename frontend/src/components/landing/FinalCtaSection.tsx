import { ArrowRight } from 'lucide-react';
import { SquaredButton } from './SquaredButton';
import { SplitLines } from './SplitLines';

export function FinalCtaSection() {
  return (
    <section className="sq-sage border-t border-[var(--line)] px-4 py-[clamp(84px,11vw,160px)] sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1440px]">
        <p className="lab-mono mb-5 text-[var(--color-fg-dim)]">10 / START WITH CLARITY</p>

        <h2 className="lab-display m-0 max-w-[1200px] text-[clamp(38px,7.2vw,122px)] text-[var(--color-fg)]">
          <SplitLines lines={['Make sense of', 'what your meter', 'is telling you.']} />
        </h2>

        <div className="mt-10 flex flex-col justify-between gap-8 border-t border-[var(--line-strong)] pt-8 md:flex-row md:items-center">
          <p className="m-0 max-w-lg text-base leading-relaxed text-[var(--color-fg)]/80 sm:text-lg">
            Understand your electricity consumption through transparent analysis, meaningful
            explanations, and responsible AI.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <SquaredButton href="#showcase" variant="ink">
              <span>Explore Damini</span>
              <ArrowRight className="h-4 w-4" />
            </SquaredButton>
            <SquaredButton href="#how-it-works" variant="outline">
              <span>See How It Works</span>
            </SquaredButton>
          </div>
        </div>
      </div>
    </section>
  );
}
