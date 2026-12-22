import { useCallback, useEffect, useState } from 'react';

interface IntroSplashProps {
  forceShow?: boolean;
  onComplete?: () => void;
}

type SplashPhase = 'play' | 'exit' | 'done';

function shouldSkipInitially(forceShow: boolean): boolean {
  if (forceShow) return false;
  if (import.meta.env.MODE === 'test') return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export function IntroSplash({ forceShow = false, onComplete }: IntroSplashProps) {
  const [phase, setPhase] = useState<SplashPhase>(() =>
    shouldSkipInitially(forceShow) ? 'done' : 'play'
  );

  const triggerExit = useCallback(() => {
    setPhase((prev) => (prev === 'play' ? 'exit' : prev));
  }, []);

  useEffect(() => {
    if (phase === 'done') return;

    if (phase === 'play') {
      const exitTimer = window.setTimeout(() => {
        setPhase('exit');
      }, 1150);

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') triggerExit();
      };
      window.addEventListener('keydown', onKeyDown);

      return () => {
        window.clearTimeout(exitTimer);
        window.removeEventListener('keydown', onKeyDown);
      };
    }

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, 560);

    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [phase, triggerExit, onComplete]);

  if (phase === 'done') {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Damini intro animation"
      data-phase={phase}
      onClick={triggerExit}
      className={`damini-splash fixed inset-0 z-[90] flex flex-col justify-between bg-[var(--color-base)] px-6 py-8 text-[var(--color-fg)] sm:px-10 sm:py-10 ${
        phase === 'exit' ? 'is-exiting' : ''
      }`}
    >
      {/* Top editorial status strip */}
      <div className="flex items-center justify-between">
        <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
          HOUSEHOLD ENERGY INTELLIGENCE
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerExit();
          }}
          className="cursor-pointer border border-[var(--line)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-fg-dim)] transition-colors hover:border-[#ff4500] hover:text-[#ff4500]"
        >
          Skip Intro
        </button>
      </div>

      {/* Centered Damini Geometric Mark + Wordmark Reveal */}
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <div className="flex items-center gap-4 sm:gap-6">
          <svg
            viewBox="0 0 32 32"
            className="h-14 w-14 shrink-0 sm:h-20 sm:w-20"
            aria-hidden="true"
            fill="none"
          >
            <rect
              x="3"
              y="4"
              width="10"
              height="24"
              fill="currentColor"
              className="damini-splash__pillar"
            />
            <rect
              x="19"
              y="4"
              width="10"
              height="14"
              fill="currentColor"
              className="damini-splash__topblock"
            />
            <rect
              x="19"
              y="21"
              width="10"
              height="7"
              fill="#ff4500"
              className="damini-splash__spark"
            />
          </svg>

          <div className="overflow-hidden">
            <span className="damini-splash__wordmark block font-display text-[clamp(44px,8vw,88px)] font-bold leading-[0.88] tracking-[-0.05em] text-[var(--color-fg)]">
              DAMINI
            </span>
          </div>
        </div>

        <div className="mt-5 overflow-hidden">
          <p className="damini-splash__tagline lab-mono m-0 text-[var(--color-fg-dim)]">
            EXPLAINABLE AI CONSUMPTION DIAGNOSTICS &bull; BUILT FOR YOU
          </p>
        </div>
      </div>

      {/* Bottom architectural sweep progress hairline */}
      <div className="space-y-2.5">
        <div className="h-[2px] w-full overflow-hidden bg-[var(--line)]">
          <div className="damini-splash__bar h-full w-full bg-[#ff4500]" />
        </div>
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-fg-dim)]">
          <span>XGBOOST + SHAP TREEEXPLAINER</span>
          <span className="text-[#ff4500]">INITIALIZING</span>
        </div>
      </div>
    </div>
  );
}
