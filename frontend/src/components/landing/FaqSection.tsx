import { useState } from 'react';
import { Plus, Minus } from 'lucide-react';
import { FAQ_ITEMS } from '../../data/landingData';
import { SplitLines } from './SplitLines';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="sq-mint scroll-mt-24 px-4 py-[clamp(72px,9vw,140px)] sm:px-6 lg:px-10"
    >
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="lab-mono mb-3 text-[var(--color-fg-dim)]">09 / FAQ</p>
          <h2 className="lab-display m-0 text-[clamp(36px,4.8vw,68px)] text-[var(--color-fg)]">
            <SplitLines lines={['Common', 'Questions.']} />
          </h2>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[var(--color-fg-dim)]">
            Clear answers about what Damini analyzes, how Explainable AI works, and where the
            system draws responsible boundaries.
          </p>
        </div>

        <div className="divide-y divide-[var(--line)] border-y border-[var(--line)] lg:col-span-8">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.question}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-6 py-6 text-left transition-colors hover:text-[#ff4500] focus-visible:outline-2 focus-visible:outline-[#ff4500]"
                >
                  <span className="flex items-baseline gap-4">
                    <span className="lab-mono text-[var(--color-fg-dim)]">0{idx + 1}</span>
                    <span className="font-display text-lg font-semibold tracking-[-0.02em] text-[var(--color-fg)] sm:text-xl">
                      {item.question}
                    </span>
                  </span>
                  <span className="shrink-0 text-[var(--color-fg)]" aria-hidden="true">
                    {isOpen ? (
                      <Minus className="h-4 w-4 text-[#ff4500]" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </span>
                </button>

                <div
                  className="grid transition-all duration-300 ease-out"
                  style={{
                    gridTemplateRows: isOpen ? '1fr' : '0fr',
                    opacity: isOpen ? 1 : 0,
                  }}
                >
                  <div className="overflow-hidden">
                    <p className="m-0 pb-6 pl-9 pr-4 text-base leading-relaxed text-[var(--color-fg-dim)]">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
