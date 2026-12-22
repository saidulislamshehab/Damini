import { useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { SplitLines } from './SplitLines';

type InfoTopic = 'responsible' | 'privacy' | null;

const CURRENT_YEAR = new Date().getFullYear();

const INFO_CONTENT: Record<Exclude<InfoTopic, null>, { title: string; body: string[] }> = {
  responsible: {
    title: 'Responsible AI Commitment',
    body: [
      'Damini detects statistically unusual consumption patterns—never legal or forensic proof of electricity theft.',
      'Every assessment pairs plain-language model drivers with legitimate alternative causes (such as vacations, power outages, seasonal appliances, or meter faults) and safe verification steps.',
    ],
  },
  privacy: {
    title: 'Data & Privacy Scope',
    body: [
      'In the MVP scope, Damini analyzes single-household daily electricity readings (date, kWh) and optional user-entered vacation or outage intervals.',
      'Damini does not operate a cross-household peer tracking network, does not connect to utility portals, and does not use consumption data to identify other consumers.',
    ],
  },
};

export function Footer() {
  const [topic, setTopic] = useState<InfoTopic>(null);

  return (
    <footer className="sq-sage relative overflow-clip border-t border-[var(--line)] px-4 pt-20 sm:px-6 lg:px-10">
      <div className="relative z-10 mx-auto max-w-[1440px]">
        <div className="grid gap-12 pb-14 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <div className="flex items-center gap-4">
              <svg viewBox="0 0 32 32" className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" aria-hidden="true" fill="none">
                <rect x="3" y="4" width="10" height="24" fill="#182113" />
                <rect x="19" y="4" width="10" height="14" fill="#182113" />
                <rect x="19" y="21" width="10" height="7" fill="#ff4500" />
              </svg>
              <h2 className="lab-display m-0 text-[clamp(48px,8vw,112px)] text-[var(--color-fg)]">
                <SplitLines lines={['DAMINI']} />
              </h2>
            </div>
            <p className="max-w-sm text-base leading-relaxed text-[var(--color-fg)]/80">
              Explainable AI for understanding household electricity consumption.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-6">
            <div>
              <p className="lab-mono mb-4 text-[var(--color-fg-dim)]">NAVIGATION</p>
              <ul className="m-0 list-none space-y-2.5 p-0 text-base font-medium sm:text-lg">
                <li>
                  <Link
                    to="/#platform"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    Platform
                  </Link>
                </li>
                <li>
                  <Link
                    to="/#how-it-works"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link
                    to="/#ai-explanations"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    AI Explanations
                  </Link>
                </li>
                <li>
                  <Link
                    to="/#faq"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="lab-mono mb-4 text-[var(--color-fg-dim)]">WORKSPACE</p>
              <ul className="m-0 list-none space-y-2.5 p-0 text-base font-medium sm:text-lg">
                <li>
                  <Link
                    to="/analyze"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    CSV Analyzer
                  </Link>
                </li>
                <li>
                  <Link
                    to="/guide"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    CSV Format Guide
                  </Link>
                </li>
                <li>
                  <Link
                    to="/dashboard"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link
                    to="/login"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link
                    to="/register"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    Register
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="lab-mono mb-4 text-[var(--color-fg-dim)]">PRODUCT INFO</p>
              <ul className="m-0 list-none space-y-2.5 p-0 text-base font-medium sm:text-lg">
                <li>
                  <Link
                    to="/about"
                    className="text-[var(--color-fg)] no-underline transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    About Damini
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setTopic('responsible')}
                    className="cursor-pointer bg-transparent p-0 text-left font-medium text-[var(--color-fg)] transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    Responsible AI
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setTopic('privacy')}
                    className="cursor-pointer bg-transparent p-0 text-left font-medium text-[var(--color-fg)] transition-colors duration-200 hover:text-[#ff4500]"
                  >
                    Data &amp; Privacy
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] py-5 font-display text-sm font-medium text-[var(--color-fg)]/70">
          <span>&copy; {CURRENT_YEAR} Damini. All rights reserved.</span>
          <span className="lab-mono text-[10px]">
            CONSUMER ENERGY INTELLIGENCE &bull; BUILT FOR YOU
          </span>
        </div>
      </div>

      {topic && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-info-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0c0b]/70 p-4 backdrop-blur-xs"
          onClick={() => setTopic(null)}
        >
          <div
            className="w-full max-w-lg border border-[var(--line-strong)] bg-[var(--color-surface)] p-7 text-[var(--color-fg)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
              <h3 id="footer-info-title" className="font-display text-2xl font-semibold">
                {INFO_CONTENT[topic].title}
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setTopic(null)}
                className="cursor-pointer p-1 text-[var(--color-fg)] transition-colors hover:text-[#ff4500]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
              {INFO_CONTENT[topic].body.map((paragraph) => (
                <p key={paragraph} className="m-0">
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
