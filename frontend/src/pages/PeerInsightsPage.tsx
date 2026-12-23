import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  FileUp,
  Info,
  Layers,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { useTheme } from '../context/themeStore';
import { useWorkspace } from '../context/workspaceStore';
import {
  comparePeerBenchmarks,
  fetchBillSamples,
  fetchPeerBenchmarks,
} from '../services/api';
import type {
  BillSampleProfile,
  PeerBenchmarksResponse,
  PeerCompareResponse,
  PeerFeatureMetric,
} from '../types/analysis';
import { parseBillsCsv } from '../utils/billCsv';

const DEFAULT_MONTHS = [210, 198, 205, 190, 220, 230, 215, 200, 90, 80, 75, 70];
const DEFAULT_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function metricBadgeClasses(status: PeerFeatureMetric['status']): string {
  switch (status) {
    case 'divergent':
      return 'border-[#ff4500]/50 bg-[#ff4500]/12 text-[#ff4500]';
    case 'watch':
      return 'border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-400';
    default:
      return 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400';
  }
}

export function PeerInsightsPage() {
  const { theme } = useTheme();
  const { reports, pushToast } = useWorkspace();
  const isDark = theme === 'dark';

  const strokeHousehold = '#ff4500';
  const strokePeer = isDark ? '#b8c0a5' : '#182113';
  const gridStroke = isDark ? 'rgba(238,236,231,0.12)' : 'rgba(20,20,18,0.1)';
  const axisColor = isDark ? '#a1a69b' : '#57534e';

  // Extract any saved reports that contain 12 monthly points
  const twelveMonthReports = useMemo(
    () => reports.filter((r) => r.scenario.series.length === 12),
    [reports]
  );

  const [benchmarks, setBenchmarks] = useState<PeerBenchmarksResponse | null>(null);
  const [samples, setSamples] = useState<BillSampleProfile[]>([]);
  const [comparison, setComparison] = useState<PeerCompareResponse | null>(null);

  const [months, setMonths] = useState<number[]>(() => {
    if (twelveMonthReports.length > 0) {
      return twelveMonthReports[0].scenario.series.map((p) => Number(p.kwh));
    }
    return DEFAULT_MONTHS;
  });
  const [monthLabels, setMonthLabels] = useState<string[]>(() => {
    if (twelveMonthReports.length > 0) {
      return twelveMonthReports[0].scenario.series.map((p) => p.date);
    }
    return DEFAULT_LABELS;
  });
  const [activeSourceLabel, setActiveSourceLabel] = useState<string>(
    twelveMonthReports.length > 0
      ? `Saved Report: ${twelveMonthReports[0].title}`
      : 'Sample: Late-Year Sharp Drop (12 Months)'
  );
  const [inspectedBandIdx, setInspectedBandIdx] = useState<number>(6);
  const [loading, setLoading] = useState<boolean>(true);
  const [comparing, setComparing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runCompare = useCallback(async (values: number[], labels: string[]) => {
    setComparing(true);
    setError(null);
    try {
      const result = await comparePeerBenchmarks({
        months: values,
        month_labels: labels,
      });
      setComparison(result);
      setInspectedBandIdx(result.matched_band.band_index);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to compute peer benchmark comparison.'
      );
    } finally {
      setComparing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      setLoading(true);
      setError(null);
      try {
        const [benchData, sampleData] = await Promise.all([
          fetchPeerBenchmarks(),
          fetchBillSamples(),
        ]);
        if (!active) return;
        setBenchmarks(benchData);
        setSamples(sampleData);
        const result = await comparePeerBenchmarks({
          months,
          month_labels: monthLabels,
        });
        if (!active) return;
        setComparison(result);
        setInspectedBandIdx(result.matched_band.band_index);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Peer benchmark service is currently unavailable.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void hydrate();
    // Only run initial hydration once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectSample = (sample: BillSampleProfile) => {
    setMonths(sample.months);
    setMonthLabels(DEFAULT_LABELS);
    setActiveSourceLabel(`Sample: ${sample.label}`);
    void runCompare(sample.months, DEFAULT_LABELS);
  };

  const handleSelectSavedReport = (reportId: string) => {
    const found = twelveMonthReports.find((r) => r.id === reportId);
    if (!found) return;
    const vals = found.scenario.series.map((p) => Number(p.kwh));
    const lbls = found.scenario.series.map((p) => p.date);
    setMonths(vals);
    setMonthLabels(lbls);
    setActiveSourceLabel(`Saved Report: ${found.title}`);
    void runCompare(vals, lbls);
  };

  const handleCsvUpload = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBillsCsv(text);
      setMonths(parsed.months);
      setMonthLabels(parsed.labels);
      setActiveSourceLabel(`CSV: ${file.name}`);
      pushToast('info', `Loaded 12 monthly values from ${file.name} for peer comparison.`);
      await runCompare(parsed.months, parsed.labels);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse 12-month CSV.';
      setError(message);
      pushToast('error', message);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const comparisonChartData = useMemo(() => {
    if (!comparison) return [];
    return comparison.chart.months.map((label, idx) => ({
      month: label,
      household: comparison.chart.values[idx],
      peer: comparison.chart.peer_reference[idx],
    }));
  }, [comparison]);

  const inspectedBand = useMemo(() => {
    if (!benchmarks) return null;
    return (
      benchmarks.bands.find((b) => b.band_index === inspectedBandIdx) ??
      benchmarks.bands[0] ??
      null
    );
  }, [benchmarks, inspectedBandIdx]);

  const inspectedBandChartData = useMemo(() => {
    if (!inspectedBand) return [];
    return inspectedBand.monthly_profile.map((val, idx) => ({
      month: DEFAULT_LABELS[idx] ?? `M${idx + 1}`,
      kwh: val,
    }));
  }, [inspectedBand]);

  return (
    <DashboardLayout
      eyebrow="ML BENCHMARKS / PEER BASELINE EXPLORER"
      titleLines={[{ text: 'Peer Usage' }, { text: 'Benchmarks.', indent: true }]}
      subtitle="Compare your 12-month electricity consumption directly against the live model's 11 usage-level peer reference profiles (peer_ref.joblib) and inspect all 5 peer comparison features."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-8">
          {/* Top Data Source Controls */}
          <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
              <div>
                <p className="lab-mono text-[#ff4500]">LIVE MODEL ARTIFACT: PEER_REF.JOBLIB</p>
                <p className="mt-1 text-sm text-[var(--color-fg-dim)]">
                  Active profile:{' '}
                  <strong className="text-[var(--color-fg)]">{activeSourceLabel}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  aria-label="Upload 12-month CSV for peer comparison"
                  className="hidden"
                  onChange={(e) => void handleCsvUpload(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-2 border border-[var(--line-strong)] bg-[var(--color-base)] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-[#ff4500]"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Upload 12-Month CSV</span>
                </button>
                <button
                  type="button"
                  disabled={comparing}
                  onClick={() => void runCompare(months, monthLabels)}
                  className="inline-flex cursor-pointer items-center gap-2 border border-[#ff4500] bg-[#ff4500] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-white disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${comparing ? 'animate-spin' : ''}`} />
                  <span>{comparing ? 'Comparing...' : 'Refresh Match'}</span>
                </button>
              </div>
            </div>

            {/* Quick Selectors: Saved 12-Month Reports + Model Samples */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                COMPARE PROFILE:
              </span>

              {twelveMonthReports.map((rep) => (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => handleSelectSavedReport(rep.id)}
                  className={`cursor-pointer border px-3 py-1.5 font-mono text-xs transition-colors ${
                    activeSourceLabel === `Saved Report: ${rep.title}`
                      ? 'border-[#ff4500] bg-[#ff4500]/10 text-[#ff4500]'
                      : 'border-[var(--line)] bg-[var(--color-base)] text-[var(--color-fg)] hover:border-[var(--line-strong)]'
                  }`}
                >
                  {rep.title}
                </button>
              ))}

              {samples.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleSelectSample(s)}
                  className={`cursor-pointer border px-3 py-1.5 font-mono text-xs transition-colors ${
                    activeSourceLabel === `Sample: ${s.label}`
                      ? 'border-[#ff4500] bg-[#ff4500]/10 text-[#ff4500]'
                      : 'border-[var(--line)] bg-[var(--color-base)] text-[var(--color-fg)] hover:border-[var(--line-strong)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 border border-[#ff4500]/50 bg-[#ff4500]/10 p-4 text-sm text-[var(--color-fg)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff4500]" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-10 text-center">
              <p className="lab-mono text-[var(--color-fg-dim)]">
                LOADING PEER BENCHMARK ARTIFACTS...
              </p>
            </div>
          ) : (
            comparison && (
              <>
                {/* KPI Summary Row */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
                    <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                      MATCHED PEER USAGE TIER
                    </p>
                    <p
                      data-testid="matched-peer-band"
                      className="mt-2 font-display text-lg font-bold text-[#ff4500]"
                    >
                      {comparison.matched_band.label}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                      Peer band average: {comparison.matched_band.mean_kwh} kWh/mo
                    </p>
                  </div>

                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
                    <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                      HOUSEHOLD MONTHLY AVG
                    </p>
                    <p className="mt-2 font-display text-2xl font-bold text-[var(--color-fg)]">
                      {comparison.household_mean_kwh} kWh
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                      Annual total: {comparison.household_total_kwh} kWh
                    </p>
                  </div>

                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
                    <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                      PEER BAND ANNUAL TOTAL
                    </p>
                    <p className="mt-2 font-display text-2xl font-bold text-[var(--color-fg)]">
                      {comparison.peer_total_kwh} kWh
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                      Delta:{' '}
                      {comparison.household_total_kwh - comparison.peer_total_kwh >= 0 ? '+' : ''}
                      {(comparison.household_total_kwh - comparison.peer_total_kwh).toFixed(1)} kWh/yr
                    </p>
                  </div>

                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
                    <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                      MODEL &amp; BENCHMARK SOURCE
                    </p>
                    <p className="mt-2 font-display text-base font-bold text-[var(--color-fg)]">
                      {comparison.model_version}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                      {benchmarks?.band_count ?? 11} usage tiers · 5 peer features
                    </p>
                  </div>
                </div>

                {/* Summary Callout */}
                <div className="border-l-4 border-l-[#ff4500] border border-[var(--line)] bg-[var(--color-surface)] p-5">
                  <p className="text-sm font-medium leading-relaxed text-[var(--color-fg)]">
                    {comparison.summary}
                  </p>
                </div>

                {/* Overlay Chart: Household vs Matched Peer Band */}
                <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Activity className="h-4 w-4 text-[#ff4500]" />
                      <h2 className="m-0 font-display text-xl font-semibold text-[var(--color-fg)]">
                        Household 12-Month Curve vs. Matched Peer Reference
                      </h2>
                    </div>
                    <span className="lab-mono text-[11px] text-[var(--color-fg-dim)]">
                      {comparison.matched_band.label}
                    </span>
                  </div>

                  <div className="h-[320px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={comparisonChartData}
                        margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                      >
                        <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" />
                        <XAxis dataKey="month" stroke={axisColor} tick={{ fontSize: 12 }} />
                        <YAxis stroke={axisColor} tick={{ fontSize: 12 }} unit=" kWh" />
                        <Tooltip />
                        <Legend />
                        <Area
                          type="monotone"
                          dataKey="household"
                          name="Household kWh"
                          stroke={strokeHousehold}
                          fill="#ff4500"
                          fillOpacity={0.14}
                          strokeWidth={2.5}
                        />
                        <Line
                          type="monotone"
                          dataKey="peer"
                          name="Matched Peer Band (kWh)"
                          stroke={strokePeer}
                          strokeWidth={2}
                          strokeDasharray="6 4"
                          dot={{ r: 3 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 5 Real Peer ML Feature Cards */}
                <div>
                  <div className="mb-4 flex items-center gap-2.5">
                    <BarChart3 className="h-4 w-4 text-[#ff4500]" />
                    <h2 className="m-0 font-display text-xl font-semibold text-[var(--color-fg)]">
                      The 5 Live Model Peer Comparison Features
                    </h2>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {comparison.peer_metrics.map((metric) => (
                      <div
                        key={metric.feature}
                        className="flex flex-col justify-between border border-[var(--line)] bg-[var(--color-surface)] p-5"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                              {metric.feature}
                            </span>
                            <span
                              className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${metricBadgeClasses(
                                metric.status
                              )}`}
                            >
                              {metric.status}
                            </span>
                          </div>
                          <h3 className="mt-2 font-display text-base font-semibold text-[var(--color-fg)]">
                            {metric.title}
                          </h3>
                          <p className="mt-2 font-display text-2xl font-bold text-[var(--color-fg)]">
                            {metric.formatted_value}
                          </p>
                        </div>
                        <p className="mt-3 border-t border-[var(--line)] pt-3 text-xs leading-relaxed text-[var(--color-fg-dim)]">
                          {metric.interpretation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* All 11 Usage-Tier Benchmark Explorer */}
                {benchmarks && (
                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
                      <div className="flex items-center gap-2.5">
                        <Layers className="h-4 w-4 text-[#ff4500]" />
                        <div>
                          <h2 className="m-0 font-display text-xl font-semibold text-[var(--color-fg)]">
                            Explore All {benchmarks.band_count} Peer Usage Tiers
                          </h2>
                          <p className="mt-0.5 text-xs text-[var(--color-fg-dim)]">
                            Inspect how seasonal baseline shapes vary from vacant/low-load homes to high-demand households.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      {benchmarks.bands.map((band) => {
                        const isMatched = band.band_index === comparison.matched_band.band_index;
                        const isSelected = band.band_index === inspectedBandIdx;
                        return (
                          <button
                            key={band.band_index}
                            type="button"
                            onClick={() => setInspectedBandIdx(band.band_index)}
                            className={`cursor-pointer border px-3 py-1.5 font-mono text-xs transition-colors ${
                              isSelected
                                ? 'border-[#ff4500] bg-[#ff4500] text-white'
                                : isMatched
                                ? 'border-[#ff4500] bg-[#ff4500]/10 text-[#ff4500]'
                                : 'border-[var(--line)] bg-[var(--color-base)] text-[var(--color-fg)] hover:border-[var(--line-strong)]'
                            }`}
                          >
                            Band {band.band_index} ({band.mean_kwh} kWh)
                            {isMatched ? ' ★' : ''}
                          </button>
                        );
                      })}
                    </div>

                    {inspectedBand && (
                      <div className="mt-6">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <p className="font-display text-base font-semibold text-[var(--color-fg)]">
                            {inspectedBand.label}
                          </p>
                          <p className="lab-mono text-[11px] text-[var(--color-fg-dim)]">
                            MEAN: {inspectedBand.mean_kwh} KWH/MO
                          </p>
                        </div>
                        <div className="h-[220px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={inspectedBandChartData}
                              margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                            >
                              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" />
                              <XAxis dataKey="month" stroke={axisColor} tick={{ fontSize: 11 }} />
                              <YAxis stroke={axisColor} tick={{ fontSize: 11 }} unit=" kWh" />
                              <Tooltip />
                              <Bar
                                dataKey="kwh"
                                name="Peer Band Avg (kWh)"
                                fill={
                                  inspectedBand.band_index === comparison.matched_band.band_index
                                    ? '#ff4500'
                                    : strokePeer
                                }
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Honest Methodology & Post-MVP Transparency Notice */}
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="border border-[var(--line)] bg-[#0c0c0b] p-6 text-[#eeece7]">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#ff4500]" />
                      <p className="lab-mono text-[#ff4500]">WHAT IS LIVE RIGHT NOW</p>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#9a9791]">
                      This page queries the live backend artifacts in <code className="text-[#eeece7]">peer_ref.joblib</code> to match your 12-month usage against 11 usage-level peer reference profiles and compute the exact 5 peer features used inside Damini&apos;s XGBoost + SHAP classifier (which lifted SGCC consumer ROC-AUC from 0.715 to 0.748).
                    </p>
                  </div>

                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
                    <div className="flex items-center gap-2">
                      <Info className="h-4 w-4 text-[#ff4500]" />
                      <p className="lab-mono text-[var(--color-fg-dim)]">
                        BENCHMARK LIMITS &amp; POST-MVP ROADMAP
                      </p>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                      {comparison.disclaimer} Opt-in, pseudonymized neighborhood/feeder-level clustering calibrated on local Bangladeshi DISCOMs (DESCO, DPDC, BPDB, BREB, NESCO, WZPDCL) remains a post-MVP research milestone.
                    </p>
                  </div>
                </div>
              </>
            )
          )}
        </div>
      </section>
    </DashboardLayout>
  );
}
