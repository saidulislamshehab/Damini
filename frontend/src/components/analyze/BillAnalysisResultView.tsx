import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { useTheme } from '../../context/themeStore';
import type { BillAnalysisResponse } from '../../types/analysis';

interface BillAnalysisResultViewProps {
  result: BillAnalysisResponse | null;
  sourceLabel?: string;
}

function formatRiskBandLabel(band: BillAnalysisResponse['risk_band']): 'Low' | 'Moderate' | 'High' {
  if (band === 'high') return 'High';
  if (band === 'moderate') return 'Moderate';
  return 'Low';
}

export function BillAnalysisResultView({ result, sourceLabel }: BillAnalysisResultViewProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const tickColor = isDark ? '#a1a69b' : '#686560';

  if (!result) {
    return (
      <div className="border border-[var(--line)] bg-[var(--color-surface)] p-8">
        <span className="lab-mono text-[#ff4500]">LIVE XGBOOST + SHAP READY</span>
        <h3 className="mt-2 font-display text-2xl font-semibold text-[var(--color-fg)]">
          12-Month Billing Anomaly Check
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-fg-dim)]">
          Load one of the 12-month sample profiles or enter your household&apos;s last 12 monthly
          kWh totals on the left, then click <strong>Analyze 12 Monthly Bills (Live AI)</strong> to
          compute SHAP attributions and peer usage-band comparisons.
        </p>
      </div>
    );
  }

  const riskLabel = formatRiskBandLabel(result.risk_band);
  const isSuspicious = result.classification === 'suspicious';
  const chartData = result.chart.months.map((label, idx) => ({
    month: label,
    kwh: result.chart.values[idx] ?? 0,
    peerReference: result.chart.peer_reference[idx] ?? 0,
  }));
  const maxImpact = Math.max(
    0.001,
    ...result.top_factors.map((f) => Math.abs(f.impact))
  );

  return (
    <div className="border border-[var(--line)] bg-[var(--color-surface)]">
      {/* Header & Risk Band Badges */}
      <div className="grid divide-y divide-[var(--line)] border-b border-[var(--line)] md:grid-cols-12 md:divide-x md:divide-y-0">
        <div className="p-6 sm:p-8 md:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-[#ff4500] bg-[#ff4500]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#ff4500]">
              Live XGBoost + SHAP ({result.mode})
            </span>
            <span
              className={`border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${
                result.risk_band === 'high'
                  ? 'border-[#ff4500] bg-[#ff4500] text-white'
                  : result.risk_band === 'moderate'
                    ? 'border-[#d97706] bg-[#d97706]/15 text-[#f59e0b]'
                    : 'border-[#15803d] bg-[#15803d]/15 text-[#22c55e]'
              }`}
            >
              Risk Band: {riskLabel}
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2.5">
            {isSuspicious ? (
              <AlertTriangle className="h-5 w-5 text-[#ff4500]" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-[#15803d]" />
            )}
            <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--color-fg)]">
              {isSuspicious ? 'Suspicious Billing Pattern' : 'Normal Billing Pattern'}
            </h3>
          </div>

          {sourceLabel && (
            <p className="lab-mono mt-1 text-[10px] text-[var(--color-fg-dim)]">
              SOURCE: {sourceLabel}
            </p>
          )}
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
            {result.summary}
          </p>
        </div>

        <div className="flex flex-col justify-between p-6 md:col-span-5">
          <div>
            <span className="lab-mono text-[var(--color-fg-dim)]">CALIBRATION POLICY</span>
            <p className="mt-2 font-display text-lg font-semibold text-[var(--color-fg)]">
              Percentile Risk Band Only
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-fg-dim)]">
              {result.is_calibrated
                ? 'Model probabilities are calibrated.'
                : 'Raw probability percentages are omitted (is_calibrated: false) because class weighting makes raw scores uncalibrated; rely on the percentile risk band and SHAP drivers.'}
            </p>
          </div>
          <div className="mt-4 border-t border-[var(--line)] pt-3 font-mono text-[11px] text-[var(--color-fg-dim)]">
            Classification: <strong className="uppercase text-[var(--color-fg)]">{result.classification}</strong>
          </div>
        </div>
      </div>

      {/* Chart + Drivers */}
      <div className="grid divide-y divide-[var(--line)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="p-6 sm:p-8 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="lab-mono text-[var(--color-fg-dim)]">
              ACTUAL MONTHLY KWH VS. PEER REFERENCE BAND
            </span>
          </div>
          <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height={300} minWidth={0}>
              <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,120,0.18)" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: tickColor, fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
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
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono' }} />
                <Bar
                  dataKey="kwh"
                  name="Actual Monthly kWh"
                  fill="#ff4500"
                  fillOpacity={0.78}
                />
                <Line
                  type="monotone"
                  dataKey="peerReference"
                  name="Peer Reference (kWh)"
                  stroke={isDark ? '#eeece7' : '#141412'}
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="divide-y divide-[var(--line)] lg:col-span-5">
          {/* Top SHAP Drivers */}
          <div className="p-6">
            <p className="lab-mono text-[#ff4500]">TOP SHAP DRIVERS</p>
            {result.top_factors.length === 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-[var(--color-fg-dim)]">
                {result.risk_band === 'low'
                  ? 'No suspicion-increasing SHAP drivers triggered because this 12-month pattern falls in the Low risk band.'
                  : 'No positive SHAP attribution drivers exceeded threshold.'}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {result.top_factors.map((factor) => {
                  const pct = Math.min(
                    100,
                    Math.max(12, Math.round((Math.abs(factor.impact) / maxImpact) * 100))
                  );
                  const increases = factor.direction === 'increases_suspicion';
                  return (
                    <div key={factor.feature} className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2 text-xs font-semibold text-[var(--color-fg)]">
                        <span>{factor.label}</span>
                        <span className="shrink-0 font-mono text-[11px] text-[#ff4500]">
                          SHAP {factor.impact.toFixed(4)}
                        </span>
                      </div>
                      <div className="h-2 w-full bg-[var(--color-raise)]">
                        <div
                          className={increases ? 'h-full bg-[#ff4500]' : 'h-full bg-[#15803d]'}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between font-mono text-[10px] text-[var(--color-fg-dim)]">
                        <span>{factor.feature}</span>
                        <span>
                          {increases ? 'Increases suspicion' : 'Decreases suspicion'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Informational Rule Notes */}
          <div className="p-6">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-[var(--color-fg-dim)]" />
              <p className="lab-mono text-[var(--color-fg-dim)]">
                INFORMATIONAL RULE NOTES (NON-OVERRIDING)
              </p>
            </div>
            <p className="mt-1 text-[11px] text-[var(--color-fg-dim)]">
              Secondary heuristics for context only—these notes never override the XGBoost risk band.
            </p>
            {result.rule_notes.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--color-fg-dim)]">
                No heuristic billing flags triggered.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {result.rule_notes.map((note) => (
                  <li
                    key={note.code}
                    className="border border-[var(--line)] bg-[var(--color-base)] px-3 py-2 text-xs text-[var(--color-fg)]"
                  >
                    <span className="mr-2 font-mono text-[10px] text-[var(--color-fg-dim)]">
                      [{note.code}]
                    </span>
                    <span>{note.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Alternative Explanations */}
          <div className="p-6">
            <p className="lab-mono text-[var(--color-fg-dim)]">ALTERNATIVE LEGITIMATE CAUSES</p>
            <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--color-fg)]">
              {result.alternative_explanations.map((alt) => (
                <li key={alt}>&bull; {alt}</li>
              ))}
            </ul>
          </div>

          {/* Safe Verification Steps */}
          <div className="p-6">
            <p className="lab-mono text-[var(--color-fg-dim)]">SAFE VERIFICATION STEPS</p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[var(--color-fg)]">
              {result.verification_steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {/* Responsible AI + SGCC Disclaimer */}
      <div className="flex items-start gap-2.5 border-t border-[var(--line)] bg-[var(--color-base)] px-6 py-4 text-xs leading-relaxed text-[var(--color-fg-dim)]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ff4500]" />
        <p className="m-0">{result.disclaimer}</p>
      </div>
    </div>
  );
}
