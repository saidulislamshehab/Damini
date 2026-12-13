import { useState, type ChangeEvent } from 'react';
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
import { Upload, CheckCircle2, AlertTriangle, FileText, RefreshCw } from 'lucide-react';
import { SHOWCASE_SCENARIOS, type ShowcasePoint, type ShowcaseScenario } from '../../data/landingData';
import { SplitLines } from './SplitLines';

interface CsvPreviewState {
  fileName: string;
  points: ShowcasePoint[];
  completenessPct: string;
  totalKwh: string;
  avgKwh: string;
  error?: string;
}

const SAMPLE_SCENARIO_ORDER: ShowcaseScenario['id'][] = ['drop', 'spike', 'normal', 'vacation'];

export function DashboardShowcaseSection() {
  const [activeId, setActiveId] = useState<ShowcaseScenario['id']>('drop');
  const [csvPreview, setCsvPreview] = useState<CsvPreviewState | null>(null);
  const [autoFeedBadge, setAutoFeedBadge] = useState<string | null>(null);

  const handleAutoFetchDemo = () => {
    setCsvPreview(null);
    setActiveId('drop');
    setAutoFeedBadge('AUTO-FETCHED: DESCO METER MTR-4092 (SIMULATED MVP FEED)');
  };

  const scenario = SHOWCASE_SCENARIOS[activeId];

  const handleCsvFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      setCsvPreview({
        fileName: file.name,
        points: [],
        completenessPct: '0%',
        totalKwh: '0 kWh',
        avgKwh: '0 kWh/day',
        error: "CSV must include a header row ('date,kwh') and at least one data row.",
      });
      return;
    }

    const header = lines[0].toLowerCase().split(',').map((h) => h.trim());
    const dateIdx = header.indexOf('date');
    const kwhIdx = header.indexOf('kwh');

    if (dateIdx === -1 || kwhIdx === -1) {
      setCsvPreview({
        fileName: file.name,
        points: [],
        completenessPct: '0%',
        totalKwh: '0 kWh',
        avgKwh: '0 kWh/day',
        error: "Missing required columns: expected 'date' and 'kwh'.",
      });
      return;
    }

    const parsed: ShowcasePoint[] = [];
    let validCount = 0;

    for (const row of lines.slice(1, 61)) {
      const cols = row.split(',').map((c) => c.trim());
      const date = cols[dateIdx] ?? '';
      const rawVal = cols[kwhIdx];
      const num = rawVal === '' || rawVal === undefined ? NaN : Number(rawVal);

      if (date && Number.isFinite(num) && num >= 0) {
        validCount++;
        parsed.push({ date, kwh: num, baseline: num });
      }
    }

    if (parsed.length === 0) {
      setCsvPreview({
        fileName: file.name,
        points: [],
        completenessPct: '0%',
        totalKwh: '0 kWh',
        avgKwh: '0 kWh/day',
        error: 'No valid numeric kWh rows were found in this file.',
      });
      return;
    }

    const total = parsed.reduce((acc, p) => acc + p.kwh, 0);
    const avg = total / parsed.length;
    const withBaseline = parsed.map((p) => ({ ...p, baseline: Number(avg.toFixed(2)) }));
    const completeness = ((validCount / (lines.length - 1)) * 100).toFixed(1);

    setCsvPreview({
      fileName: file.name,
      points: withBaseline,
      completenessPct: `${completeness}%`,
      totalKwh: `${total.toFixed(1)} kWh`,
      avgKwh: `${avg.toFixed(1)} kWh/day`,
    });
  };

  const chartData = csvPreview && !csvPreview.error ? csvPreview.points : scenario.series;
  const flaggedDates = scenario.series.filter((p) => p.flagged || p.context);
  const flagStart = flaggedDates[0]?.date;
  const flagEnd = flaggedDates[flaggedDates.length - 1]?.date;

  return (
    <section
      id="showcase"
      className="sq-ink scroll-mt-24 px-4 py-[clamp(72px,9vw,140px)] sm:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col justify-between gap-6 border-b border-[var(--line)] pb-10 lg:flex-row lg:items-end">
          <div>
            <p className="lab-mono mb-3 text-[#ff4500]">05 / PRODUCT INTERFACE PREVIEW</p>
            <h2 className="lab-display m-0 text-[clamp(32px,5vw,76px)] text-[var(--color-fg)]">
              <SplitLines lines={['Inside the Damini', 'Consumer Workspace.']} />
            </h2>
          </div>

          <div className="max-w-md space-y-2">
            <span className="lab-mono inline-block border border-[var(--line-strong)] px-2.5 py-1 text-[var(--color-fg-dim)]">
              INTERACTIVE SAMPLE DATA PREVIEW
            </span>
            <p className="m-0 text-sm leading-relaxed text-[var(--color-fg-dim)]">
              Switch between illustrative household scenarios, test{' '}
              <strong className="text-[var(--color-fg)]">Automatic Meter Fetch</strong>, or preview
              a local <code className="text-[var(--color-fg)]">date,kwh</code> CSV file.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border border-[var(--line)] bg-[var(--color-surface)] p-3 sm:p-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sample household scenarios">
            {SAMPLE_SCENARIO_ORDER.map((id) => {
              const item = SHOWCASE_SCENARIOS[id];
              const isActive = !csvPreview && !autoFeedBadge && activeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setCsvPreview(null);
                    setAutoFeedBadge(null);
                    setActiveId(id);
                  }}
                  className={`cursor-pointer px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.06em] transition-colors sm:text-sm ${
                    isActive
                      ? 'bg-[#ff4500] text-white'
                      : 'border border-[var(--line)] bg-transparent text-[var(--color-fg)]/80 hover:border-[var(--line-strong)] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoFetchDemo}
              className={`inline-flex cursor-pointer items-center gap-2 border px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-colors ${
                autoFeedBadge
                  ? 'border-[#ff4500] bg-[#ff4500] text-white'
                  : 'border-[var(--line-strong)] bg-[var(--color-raise)] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-white'
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Auto-Fetch Demo Meter</span>
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 border border-[var(--line-strong)] bg-[var(--color-raise)] px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-fg)] transition-colors hover:border-[#ff4500] hover:text-white">
              <Upload className="h-3.5 w-3.5 text-[#ff4500]" />
              <span>{csvPreview ? `Loaded: ${csvPreview.fileName}` : 'Upload Local CSV'}</span>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  setAutoFeedBadge(null);
                  void handleCsvFile(e);
                }}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {autoFeedBadge && (
          <div className="mt-4 flex items-center justify-between border border-[#b8c0a5]/40 bg-[#b8c0a5]/10 px-4 py-2.5">
            <span className="lab-mono text-[#b8c0a5]">{autoFeedBadge}</span>
            <button
              type="button"
              onClick={() => setAutoFeedBadge(null)}
              className="lab-mono cursor-pointer text-[#9a9791] underline hover:text-white"
            >
              Clear
            </button>
          </div>
        )}

        {csvPreview?.error && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between border border-[#ff4500] bg-[#ff4500]/12 px-4 py-3 text-sm text-[#eeece7]"
          >
            <span>{csvPreview.error}</span>
            <button
              type="button"
              onClick={() => setCsvPreview(null)}
              className="lab-mono cursor-pointer text-[#ff4500] underline"
            >
              Reset to Sample
            </button>
          </div>
        )}

        <div className="mt-6 border border-[var(--line)] bg-[var(--color-surface)]">
          <div className="grid divide-y divide-[var(--line)] border-b border-[var(--line)] md:grid-cols-12 md:divide-x md:divide-y-0">
            <div className="p-6 md:col-span-5">
              <div className="flex items-center gap-2.5">
                {csvPreview && !csvPreview.error ? (
                  <>
                    <FileText className="h-5 w-5 text-[#b8c0a5]" />
                    <span className="lab-mono text-[#b8c0a5]">
                      CLIENT-SIDE CSV PREVIEW (NO MODEL INFERENCE)
                    </span>
                  </>
                ) : scenario.statusTone === 'caution' ? (
                  <>
                    <AlertTriangle className="h-5 w-5 text-[#ff4500]" />
                    <span className="lab-mono text-[#ff4500]">{scenario.assessmentNote}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-[#b8c0a5]" />
                    <span className="lab-mono text-[#b8c0a5]">{scenario.assessmentNote}</span>
                  </>
                )}
              </div>

              <h3 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-white">
                {csvPreview && !csvPreview.error
                  ? 'Local CSV Time-Series Preview'
                  : scenario.statusLabel}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                {csvPreview && !csvPreview.error
                  ? `Parsed ${csvPreview.points.length} valid daily readings from ${csvPreview.fileName}. Anomaly scoring and SHAP attribution require the backend Python XGBoost pipeline.`
                  : scenario.summary}
              </p>
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-[var(--line)] sm:grid-cols-4 sm:divide-y-0 md:col-span-7">
              <div className="flex flex-col justify-between p-5">
                <span className="lab-mono text-[var(--color-fg-dim)]">PERIOD TOTAL</span>
                <span className="mt-3 font-display text-2xl font-bold tabular-nums text-white">
                  {csvPreview && !csvPreview.error ? csvPreview.totalKwh : scenario.monthlyTotalKwh}
                </span>
              </div>
              <div className="flex flex-col justify-between p-5">
                <span className="lab-mono text-[var(--color-fg-dim)]">DAILY MEAN</span>
                <span className="mt-3 font-display text-2xl font-bold tabular-nums text-white">
                  {csvPreview && !csvPreview.error ? csvPreview.avgKwh : scenario.dailyAverageKwh}
                </span>
              </div>
              <div className="flex flex-col justify-between p-5">
                <span className="lab-mono text-[var(--color-fg-dim)]">COMPLETENESS</span>
                <span className="mt-3 font-display text-2xl font-bold tabular-nums text-[#b8c0a5]">
                  {csvPreview && !csvPreview.error
                    ? csvPreview.completenessPct
                    : scenario.completenessPct}
                </span>
              </div>
              <div className="flex flex-col justify-between p-5">
                <span className="lab-mono text-[var(--color-fg-dim)]">INTERVAL</span>
                <span className="mt-3 font-display text-lg font-semibold text-white">
                  {csvPreview && !csvPreview.error ? 'Preview Only' : scenario.flaggedWindow}
                </span>
              </div>
            </div>
          </div>

          <div className="grid divide-y divide-[var(--line)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="p-6 sm:p-8 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <span className="lab-mono text-[var(--color-fg-dim)]">
                  DAILY CONSUMPTION TIMELINE (KWH)
                </span>
                {csvPreview && !csvPreview.error && (
                  <button
                    type="button"
                    onClick={() => setCsvPreview(null)}
                    className="lab-mono cursor-pointer text-[#ff4500] underline"
                  >
                    Return to Sample Scenarios
                  </button>
                )}
              </div>

              <div className="h-[300px] w-full min-w-0">
                <ResponsiveContainer width="100%" height={300} minWidth={0}>
                  <ComposedChart data={chartData} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="showcaseFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#b8c0a5" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#b8c0a5" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(238,236,231,0.08)" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#9a9791', fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: 'rgba(238,236,231,0.16)' }}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#9a9791', fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0c0c0b',
                        border: '1px solid rgba(238,236,231,0.25)',
                        borderRadius: 0,
                        color: '#eeece7',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono',
                      }}
                    />
                    {!csvPreview && flagStart && flagEnd && (
                      <ReferenceArea
                        x1={flagStart}
                        x2={flagEnd}
                        fill={scenario.statusTone === 'caution' ? '#ff4500' : '#b8c0a5'}
                        fillOpacity={0.14}
                        stroke={scenario.statusTone === 'caution' ? '#ff4500' : '#b8c0a5'}
                        strokeOpacity={0.45}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="kwh"
                      name="Daily kWh"
                      stroke="#eeece7"
                      strokeWidth={2}
                      fill="url(#showcaseFill)"
                    />
                    <Line
                      type="monotone"
                      dataKey="baseline"
                      name="Mean / Baseline"
                      stroke="#b8c0a5"
                      strokeDasharray="5 5"
                      strokeWidth={1.5}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="divide-y divide-[var(--line)] lg:col-span-5">
              <div className="p-6">
                <p className="lab-mono text-[#ff4500]">MODEL EXPLANATION PANEL</p>
                <ul className="mt-4 space-y-3">
                  {scenario.factors.map((f) => (
                    <li key={f.label} className="border-l-2 border-[#ff4500] pl-3">
                      <p className="text-sm font-semibold text-white">{f.label}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-fg-dim)]">
                        {f.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-6">
                <p className="lab-mono text-[#b8c0a5]">ALTERNATIVE EXPLANATIONS</p>
                <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--color-fg)]/85">
                  {scenario.alternatives.map((alt) => (
                    <li key={alt}>&bull; {alt}</li>
                  ))}
                </ul>
              </div>

              <div className="p-6">
                <p className="lab-mono text-[var(--color-fg-dim)]">SAFE VERIFICATION GUIDANCE</p>
                <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[var(--color-fg)]/85">
                  {scenario.verificationSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
