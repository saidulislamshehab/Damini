import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { SquaredButton } from './SquaredButton';
import { HeroInteractiveText } from './HeroInteractiveText';
import { useParallax } from '../../hooks/useParallax';

export function HeroSection() {
  const [mounted, setMounted] = useState(false);
  const { containerRef, offsetY } = useParallax<HTMLDivElement>(34);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <section
      id="top"
      className="sq-hero-bg relative flex min-h-[max(100svh,760px)] flex-col justify-between px-4 pb-6 pt-[104px] sm:px-6 md:grid md:grid-cols-12 md:gap-x-6 md:gap-y-0 lg:px-10"
    >
      {/* Right Squared-inspired clip-path portal (placed behind overlapping headline on desktop) */}
      <div
        ref={containerRef}
        className={`lab-b-portal relative order-2 min-h-[440px] md:order-none md:col-span-6 md:col-start-7 md:row-start-1 md:min-h-0 ${
          mounted ? 'is-open' : ''
        }`}
      >
        <div className="lab-b-window flex flex-col justify-between p-6 text-[#eeece7] sm:p-8">
          {/* Parallax smart meter backdrop */}
          <div
            className="pointer-events-none absolute inset-[-8%] will-change-transform"
            style={{ transform: `translate3d(0, ${offsetY.toFixed(1)}px, 0)` }}
            aria-hidden="true"
          >
            <img
              src="/assets/smart-meter.jpg"
              alt=""
              className="h-full w-full object-cover object-center opacity-55 brightness-75 contrast-110"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(15,22,32,0.48) 0%, rgba(15,22,32,0.42) 45%, rgba(12,12,11,0.92) 100%)',
              }}
            />
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 bg-[#ff4500]" aria-hidden="true" />
              <span className="lab-mono text-white/85">DIGITAL SMART METER TELEMETRY</span>
            </div>
            <span className="lab-mono text-[#b8c0a5]">XGBOOST + SHAP</span>
          </div>

          {/* Floating analytical waveform strip */}
          <div className="sq-hero-float relative z-10 mt-auto border border-white/15 bg-[#0c0c0b]/78 p-5 backdrop-blur-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="lab-mono text-[#ff4500]">ILLUSTRATIVE CONSUMPTION SIGNAL</span>
              <span className="lab-mono text-white/60">PATTERN INDICATOR ONLY</span>
            </div>

            <svg
              viewBox="0 0 640 150"
              className="w-full"
              role="img"
              aria-label="Illustrative daily electricity consumption waveform highlighting an unusual multi-day interval"
            >
              {[30, 75, 120].map((y) => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="640"
                  y2={y}
                  stroke="rgba(238,236,231,0.12)"
                  strokeDasharray="3 5"
                />
              ))}
              <rect
                x="315"
                y="14"
                width="148"
                height="122"
                fill="rgba(255, 69, 0, 0.16)"
                stroke="rgba(255, 69, 0, 0.55)"
              />
              <path
                d="M 12 104 L 84 102 L 156 106 L 228 100 L 300 103 L 372 101 L 444 103 L 516 102 L 628 101"
                fill="none"
                stroke="#b8c0a5"
                strokeWidth="1.5"
                strokeDasharray="6 6"
                opacity="0.75"
              />
              <path
                d="M 12 108 L 64 100 L 116 110 L 168 97 L 220 105 L 272 99 L 315 95 L 352 38 L 390 28 L 428 34 L 463 44 L 502 98 L 560 104 L 628 100"
                fill="none"
                stroke="#eeece7"
                strokeWidth="2.4"
              />
              {[
                [352, 38],
                [390, 28],
                [428, 34],
                [463, 44],
              ].map(([cx, cy], idx) => (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r="4.5"
                  fill="#0c0c0b"
                  stroke="#ff4500"
                  strokeWidth="2.5"
                />
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Left interactive typography column */}
      <div className="pointer-events-none relative z-20 order-1 flex flex-col justify-between gap-8 md:order-none md:col-span-6 md:col-start-1 md:row-start-1 md:py-2">
        <div className="pt-2">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 bg-[#ff4500]" aria-hidden="true" />
            <p className="lab-mono m-0 text-[var(--color-fg-dim)]">
              Built for Bangladesh Households
            </p>
          </div>
        </div>

        <h1 className="lab-display pointer-events-auto m-0 w-fit text-[clamp(34px,5.6vw,92px)] text-[var(--color-fg)]">
          <HeroInteractiveText
            immediate={mounted}
            lines={[
              { text: 'Your electricity' },
              { text: 'usage. Finally', indent: true },
              { text: 'understood.' },
            ]}
          />
        </h1>

        <div className="pointer-events-auto grid w-full max-w-[540px] grid-cols-1 gap-6 pb-2">
          <p className="m-0 text-[clamp(16px,1.28vw,19px)] leading-[1.5] text-[var(--color-fg)]/82">
            Unexpected electricity bills and unusual consumption patterns deserve more than
            guesswork. Damini uses Explainable AI to help you understand what is happening with your
            household electricity consumption.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <SquaredButton href="#showcase" variant="flame">
              <span>Explore Damini</span>
              <ArrowRight className="h-4 w-4" />
            </SquaredButton>
            <SquaredButton href="#how-it-works" variant="outline">
              <span>See How It Works</span>
            </SquaredButton>
          </div>

          <p className="lab-mono m-0 text-[var(--color-fg-dim)]">
            Designed for household electricity consumers in Bangladesh.
          </p>
        </div>
      </div>
    </section>
  );
}
