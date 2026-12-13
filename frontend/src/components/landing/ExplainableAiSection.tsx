import {
  ResponsiveContainer,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  Line,
  ComposedChart,
} from 'recharts';
import { SHOWCASE_SCENARIOS } from '../../data/landingData';
import { SplitLines } from './SplitLines';
import { useTheme } from '../../context/themeStore';

export function ExplainableAiSection() {
  const sample = SHOWCASE_SCENARIOS.drop;
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const strokeMain = isDark ? '#eeece7' : '#141412';
  const strokeBaseline = isDark ? '#a1a69b' : '#686560';
  const gridStroke = isDark ? 'rgba(238,236,231,0.1)' : 'rgba(20,20,18,0.1)';

  return (
    <section
      id="ai-explanations"
      className="sq-mint scroll-mt-24 px-4 py-[clamp(72px,9vw,140px)] sm:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="grid gap-8 border-b border-[var(--line)] pb-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="lab-mono bg-[var(--color-fg)] px-2.5 py-1 text-[var(--color-base)]">
                04 / EXPLAINABLE AI
              </span>
              <span className="lab-mono border border-[#ff4500] px-2.5 py-1 text-[#ff4500]">
                SAMPLE DATA DEMONSTRATION
              </span>
            </div>
            <h2 className="lab-display m-0 text-[clamp(36px,6vw,96px)] text-[var(--color-fg)]">
              <SplitLines lines={['AI should', 'explain itself.']} />
            </h2>
          </div>

          <p className="m-0 text-base leading-relaxed text-[var(--color-fg-dim)] lg:col-span-5">
            Damini does not stop at a normal or suspicious label. Using SHAP (TreeExplainer)
            feature attribution, it surfaces which consumption patterns drove the assessment—alongside
            legitimate explanations worth checking first.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-7">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="lab-mono text-[var(--color-fg-dim)]">
                  ILLUSTRATIVE HOUSEHOLD TIMELINE (SAMPLE)
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.02em] text-[var(--color-fg)]">
                  Daily kWh vs. Recent Household Baseline
                </h3>
              </div>
              <span className="lab-mono bg-[#ff4500]/12 px-3 py-1.5 text-[#ff4500]">
                Highlighted Window: {sample.flaggedWindow}
              </span>
            </div>

            <div className="h-[290px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={290} minWidth={0}>
                <ComposedChart data={sample.series} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="xaiAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={strokeMain} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={strokeMain} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: strokeBaseline, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: strokeBaseline, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    unit=" kWh"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0b0c0a' : '#141412',
                      border: isDark ? '1px solid rgba(255,255,255,0.16)' : 'none',
                      borderRadius: 0,
                      color: '#f5f3f0',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono',
                    }}
                  />
                  <ReferenceArea
                    x1="D12"
                    x2="D18"
                    fill="#ff4500"
                    fillOpacity={0.14}
                    stroke="#ff4500"
                    strokeOpacity={0.45}
                  />
                  <Area
                    type="monotone"
                    dataKey="kwh"
                    name="Recorded kWh"
                    stroke={strokeMain}
                    strokeWidth={2.25}
                    fill="url(#xaiAreaFill)"
                  />
                  <Line
                    type="monotone"
                    dataKey="baseline"
                    name="Recent Baseline"
                    stroke={strokeBaseline}
                    strokeWidth={1.75}
                    strokeDasharray="5 5"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-[var(--line)] pt-4 text-xs text-[var(--color-fg-dim)]">
              <span className="flex items-center gap-2">
                <span className="inline-block h-0.5 w-5 bg-[var(--color-fg)]" />
                Recorded daily kWh
              </span>
              <span className="flex items-center gap-2">
                <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[var(--color-fg-dim)]" />
                Household baseline
              </span>
              <span className="flex items-center gap-2">
                <span className="inline-block h-3 w-3 border border-[#ff4500] bg-[#ff4500]/20" />
                Unusual interval (sample)
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            <div className="border border-[var(--line)] bg-[var(--color-base)] p-6">
              <p className="lab-mono text-[#ff4500]">TOP CONTRIBUTING PATTERNS (SAMPLE)</p>
              <p className="mt-3 text-base font-medium leading-snug text-[var(--color-fg)]">
                &ldquo;Recorded consumption dropped sharply below your recent household baseline
                during this window.&rdquo;
              </p>

              <div className="mt-5 space-y-4">
                {sample.factors.map((factor) => (
                  <div key={factor.label} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--color-fg)]">
                      <span>{factor.label}</span>
                      <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                        {factor.direction === 'up' ? '↑ INCREASES ATTENTION' : '↓ OFFSET'}
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-[var(--color-raise)]">
                      <div
                        className={factor.direction === 'up' ? 'h-full bg-[#ff4500]' : 'h-full bg-[var(--color-fg)]'}
                        style={{ width: `${factor.relativeWeight}%` }}
                      />
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--color-fg-dim)]">
                      {factor.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <p className="lab-mono text-[var(--color-fg-dim)]">
                POSSIBLE ALTERNATIVE EXPLANATIONS
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--color-fg)]">
                {sample.alternatives.map((alt) => (
                  <li key={alt} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#ff4500]" aria-hidden="true" />
                    <span>{alt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
