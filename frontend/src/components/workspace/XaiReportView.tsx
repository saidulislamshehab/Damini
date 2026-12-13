import { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Printer, Sparkles } from 'lucide-react';
import type { ShowcaseScenario } from '../../data/landingData';
import { useWorkspace } from '../../context/workspaceStore';
import { useTheme } from '../../context/themeStore';
import { getAuthBearerToken } from '../../lib/neonAuth';
import { requestAiExplanationApi } from '../../lib/neonApi';
import { isNeonFunctionEnabled } from '../../lib/neonConfig';
import { SquaredButton } from '../landing/SquaredButton';

interface XaiReportViewProps {
  title?: string;
  sourceName?: string;
  scenario: ShowcaseScenario;
  darkTheme?: boolean;
}

export function XaiReportView({
  title,
  sourceName,
  scenario,
  darkTheme = false,
}: XaiReportViewProps) {
  const { user, intervals } = useWorkspace();
  const { theme } = useTheme();
  const isDarkChart = darkTheme || theme === 'dark';
  const tickColor = isDarkChart ? '#a1a69b' : '#686560';
  const lineMainColor = isDarkChart ? '#eeece7' : '#141412';
  const [aiBriefing, setAiBriefing] = useState<string | null>(null);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const flaggedPoints = scenario.series.filter((p) => p.flagged || p.context);
  const flagStart = flaggedPoints[0]?.date;
  const flagEnd = flaggedPoints[flaggedPoints.length - 1]?.date;

  const handleRequestAiBriefing = () => {
    setAiLoading(true);
    setAiStatusNote(null);
    void (async () => {
      try {
        const token = await getAuthBearerToken();
        if (!token) {
          setAiStatusNote('Sign in with Neon Auth to request a live Neon AI Gateway briefing.');
          return;
        }
        const res = await requestAiExplanationApi(token, {
          reportTitle: title || scenario.label,
          classification: scenario.statusLabel,
          summary: scenario.summary,
          factors: scenario.factors.map((f) => ({
            label: f.label,
            impact: `${f.relativeWeight}% (${f.direction})`,
            detail: f.detail,
          })),
          contextNotes: intervals.map((i) => `${i.type}: ${i.startDate} to ${i.endDate}`),
        });
        if (res.ok && res.explanation) {
          setAiBriefing(res.explanation);
          setAiStatusNote(`Generated via Neon AI Gateway (${res.model})`);
        } else {
          setAiBriefing(null);
          setAiStatusNote(
            `Neon AI Gateway returned HTTP ${res.gatewayStatus}: ${res.error || 'No models available / AI Gateway credits required.'}`
          );
        }
      } catch (err) {
        setAiStatusNote(err instanceof Error ? err.message : 'AI Gateway request failed.');
      } finally {
        setAiLoading(false);
      }
    })();
  };

  return (
    <div className={`border border-[var(--line)] ${darkTheme ? 'bg-[var(--color-surface)]' : 'bg-[var(--color-surface)]'}`}>
      {/* Top Status & KPI Bar */}
      <div className="grid divide-y divide-[var(--line)] border-b border-[var(--line)] md:grid-cols-12 md:divide-x md:divide-y-0">
        <div className="p-6 sm:p-8 md:col-span-5">
          <div className="flex items-center gap-2.5">
            {scenario.statusTone === 'caution' ? (
              <AlertTriangle className="h-5 w-5 text-[#ff4500]" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-[#15803d]" />
            )}
            <span
              className={`lab-mono ${
                scenario.statusTone === 'caution'
                  ? 'text-[#ff4500]'
                  : darkTheme
                    ? 'text-[#b8c0a5]'
                    : 'text-[#15803d]'
              }`}
            >
              {scenario.assessmentNote}
            </span>
          </div>

          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--color-fg)] sm:text-3xl">
            {title || scenario.statusLabel}
          </h2>
          {sourceName && (
            <p className="lab-mono mt-1 text-[10px] text-[var(--color-fg-dim)]">
              SOURCE: {sourceName}
            </p>
          )}
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
            {scenario.summary}
          </p>
        </div>

        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--line)] sm:grid-cols-4 sm:divide-y-0 md:col-span-7">
          <div className="flex flex-col justify-between p-5">
            <span className="lab-mono text-[var(--color-fg-dim)]">PERIOD TOTAL</span>
            <span className="mt-3 font-display text-2xl font-bold tabular-nums text-[var(--color-fg)]">
              {scenario.monthlyTotalKwh}
            </span>
          </div>
          <div className="flex flex-col justify-between p-5">
            <span className="lab-mono text-[var(--color-fg-dim)]">DAILY MEAN</span>
            <span className="mt-3 font-display text-2xl font-bold tabular-nums text-[var(--color-fg)]">
              {scenario.dailyAverageKwh}
            </span>
          </div>
          <div className="flex flex-col justify-between p-5">
            <span className="lab-mono text-[var(--color-fg-dim)]">COMPLETENESS</span>
            <span className="mt-3 font-display text-2xl font-bold tabular-nums text-[#ff4500]">
              {scenario.completenessPct}
            </span>
          </div>
          <div className="flex flex-col justify-between p-5">
            <span className="lab-mono text-[var(--color-fg-dim)]">FLAGGED WINDOW</span>
            <span className="mt-3 font-display text-base font-semibold text-[var(--color-fg)]">
              {scenario.flaggedWindow}
            </span>
          </div>
        </div>
      </div>

      {/* Main Timeline & XAI Panel */}
      <div className="grid divide-y divide-[var(--line)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="p-6 sm:p-8 lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <span className="lab-mono text-[var(--color-fg-dim)]">
              DAILY CONSUMPTION TIMELINE (KWH)
            </span>
            <SquaredButton
              variant="outline"
              onClick={() => window.print()}
              className="[--button-046-padding:0.55em_0.9em]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="text-xs">Print Report</span>
            </SquaredButton>
          </div>

          <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height={300} minWidth={0}>
              <ComposedChart data={scenario.series} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="reportAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ff4500" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#ff4500" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,120,0.18)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: tickColor, fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDarkChart ? '#0b0c0a' : '#141412',
                    border: isDarkChart ? '1px solid rgba(255,255,255,0.16)' : 'none',
                    borderRadius: 0,
                    color: '#f5f3f0',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                {flagStart && flagEnd && (
                  <ReferenceArea
                    x1={flagStart}
                    x2={flagEnd}
                    fill={scenario.statusTone === 'caution' ? '#ff4500' : '#15803d'}
                    fillOpacity={0.14}
                    stroke={scenario.statusTone === 'caution' ? '#ff4500' : '#15803d'}
                    strokeOpacity={0.45}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="kwh"
                  name="Daily kWh"
                  stroke={lineMainColor}
                  strokeWidth={2.2}
                  fill="url(#reportAreaFill)"
                />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  name="Household Baseline"
                  stroke={tickColor}
                  strokeDasharray="5 5"
                  strokeWidth={1.6}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="divide-y divide-[var(--line)] lg:col-span-5">
          <div className="p-6">
            <p className="lab-mono text-[#ff4500]">SHAP ATTRIBUTION DRIVERS</p>
            <div className="mt-4 space-y-4">
              {scenario.factors.map((f) => (
                <div key={f.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold text-[var(--color-fg)]">
                    <span>{f.label}</span>
                  </div>
                  <div className="h-2 w-full bg-[var(--color-raise)]">
                    <div
                      className={f.direction === 'up' ? 'h-full bg-[#ff4500]' : 'h-full bg-[var(--color-fg)]'}
                      style={{ width: `${f.relativeWeight}%` }}
                    />
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--color-fg-dim)]">{f.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6">
            <p className="lab-mono text-[var(--color-fg-dim)]">ALTERNATIVE LEGITIMATE CAUSES</p>
            <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--color-fg)]">
              {scenario.alternatives.map((alt) => (
                <li key={alt}>&bull; {alt}</li>
              ))}
            </ul>
          </div>

          <div className="p-6">
            <p className="lab-mono text-[var(--color-fg-dim)]">SAFE VERIFICATION STEPS</p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[var(--color-fg)]">
              {scenario.verificationSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>

          {isNeonFunctionEnabled && user && (
            <div className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="lab-mono text-[#ff4500]">NEON AI GATEWAY SUMMARY</p>
                <SquaredButton
                  variant="outline"
                  onClick={handleRequestAiBriefing}
                  disabled={aiLoading}
                  className="[--button-046-padding:0.45em_0.85em]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span className="text-[11px]">
                    {aiLoading ? 'Generating...' : 'Plain-Language Briefing'}
                  </span>
                </SquaredButton>
              </div>
              {aiStatusNote && (
                <p className="mt-2 font-mono text-[10px] text-[var(--color-fg-dim)]">
                  {aiStatusNote}
                </p>
              )}
              {aiBriefing && (
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[var(--color-fg)]">
                  {aiBriefing}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
