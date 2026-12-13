import { MARQUEE_ITEMS } from '../../data/landingData';

export function ContextMarquee() {
  return (
    <section
      aria-label="Damini key capabilities strip"
      className="sq-sage border-y border-[var(--line)] px-4 py-5 sm:px-6 lg:px-10"
    >
      <div className="mx-auto flex max-w-[1440px] items-center gap-5">
        <div className="hidden shrink-0 border-r border-[var(--line)] pr-5 sm:block">
          <p className="lab-mono text-[var(--color-fg-dim)]">
            DAMINI
            <br />
            CAPABILITIES
          </p>
        </div>

        <div className="sq-logos__viewport flex-1">
          <div className="sq-marquee-track items-center">
            {[0, 1].map((dupIdx) => (
              <div key={dupIdx} className="flex items-center" aria-hidden={dupIdx === 1}>
                {MARQUEE_ITEMS.map((item) => (
                  <div key={`${dupIdx}-${item}`} className="flex items-center">
                    <span className="whitespace-nowrap px-6 font-display text-sm font-medium uppercase tracking-[0.06em] text-[var(--color-fg)] sm:px-8 sm:text-base">
                      {item}
                    </span>
                    <span className="h-2 w-2 shrink-0 bg-[#ff4500]" aria-hidden="true" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
