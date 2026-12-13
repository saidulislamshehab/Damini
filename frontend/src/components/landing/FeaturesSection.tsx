import { KEY_FEATURES } from '../../data/landingData';
import { SplitLines } from './SplitLines';
import { useParallax } from '../../hooks/useParallax';

export function FeaturesSection() {
  const { containerRef, offsetY } = useParallax<HTMLElement>(22);

  return (
    <section
      id="why-damini"
      className="sq-mint scroll-mt-24 px-4 py-[clamp(72px,9vw,140px)] sm:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-14 flex flex-col justify-between gap-6 border-b border-[var(--line)] pb-10 lg:flex-row lg:items-end">
          <div>
            <p className="lab-mono mb-3 text-[var(--color-fg-dim)]">06 / KEY CAPABILITIES</p>
            <h2 className="lab-display m-0 max-w-4xl text-[clamp(34px,5vw,78px)] text-[var(--color-fg)]">
              <SplitLines lines={['Everything you need to', 'understand your usage.']} />
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[var(--color-fg-dim)]">
            Every component is designed for non-technical household consumers—turning daily meter
            numbers into calm, structured clarity.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {KEY_FEATURES.map((feat) => {
            const hasPhotoBackdrop = feat.number === '03';
            return (
              <article
                key={feat.number}
                ref={hasPhotoBackdrop ? containerRef : undefined}
                className={`${feat.span} ${feat.accent} group relative flex min-h-[250px] flex-col justify-between overflow-hidden border border-[var(--line)] p-7 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 sm:p-9`}
              >
                {hasPhotoBackdrop && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[-12%] opacity-35 transition-opacity duration-500 group-hover:opacity-50"
                    style={{ transform: `translate3d(0, ${offsetY.toFixed(1)}px, 0)` }}
                  >
                    <img
                      src="/assets/solar-home.jpg"
                      alt=""
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c0b] via-[#0c0c0b]/75 to-[#0c0c0b]/45" />
                  </div>
                )}

                <div className="relative z-10 flex items-start justify-between gap-4">
                  <span className="font-display text-4xl font-bold tracking-[-0.04em] text-[#ff4500]">
                    {feat.number}
                  </span>
                  <span className="h-2.5 w-2.5 border border-current opacity-40 transition-colors duration-300 group-hover:border-[#ff4500] group-hover:bg-[#ff4500] group-hover:opacity-100" />
                </div>

                <div className="relative z-10 mt-10 space-y-2.5">
                  <h3 className="m-0 font-display text-2xl font-semibold tracking-[-0.03em] text-[var(--color-fg)] sm:text-[28px]">
                    {feat.title}
                  </h3>
                  <p className="m-0 max-w-xl text-sm leading-relaxed text-[var(--color-fg-dim)] sm:text-base">
                    {feat.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
