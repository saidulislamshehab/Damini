import { useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, ArrowRight, RefreshCw } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { BillAnalysisResultView } from '../components/analyze/BillAnalysisResultView';
import { BillAnalyzerForm } from '../components/analyze/BillAnalyzerForm';
import { XaiReportView } from '../components/workspace/XaiReportView';
import { DailyConsumptionCharts } from '../components/workspace/DailyConsumptionCharts';
import { MultiMeterOverlayChart } from '../components/workspace/MultiMeterOverlayChart';
import { SHOWCASE_SCENARIOS, type ShowcasePoint, type ShowcaseScenario } from '../data/landingData';
import { useWorkspace, type HouseholdMeter } from '../context/workspaceStore';
import {
  analyzeAutoFetchViaFastApi,
  analyzeCsvViaFastApi,
  fetchAllMetersSimultaneously,
  type SimultaneousSyncBatch,
} from '../lib/neonApi';
import { ApiError } from '../services/api';
import type { BillAnalysisResponse } from '../types/analysis';
import { billAnalysisToScenario } from '../utils/billToScenario';

const SCENARIO_IDS: ShowcaseScenario['id'][] = ['drop', 'spike', 'normal', 'vacation'];

export function DashboardAnalyzePage() {
  const { user, intervals, meters, saveCustomCsvReport, saveScenarioReport, saveAnalysisReport, addInterval, pushToast } =
    useWorkspace();
  const navigate = useNavigate();
  const [inputMode, setInputMode] = useState<'manual' | 'auto' | 'batch' | 'bills'>('bills');
  const [selectedMeterId, setSelectedMeterId] = useState(meters[0]?.id ?? '');
  const [autoMeterRef, setAutoMeterRef] = useState(user?.meterNumber || 'MTR-DHK-4092');
  const [selectedScenario, setSelectedScenario] = useState<ShowcaseScenario['id']>('drop');
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [previewScenario, setPreviewScenario] = useState<ShowcaseScenario>(SHOWCASE_SCENARIOS.drop);
  const [sourceName, setSourceName] = useState('Sample Profile');
  const [batchResult, setBatchResult] = useState<SimultaneousSyncBatch | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [billResult, setBillResult] = useState<BillAnalysisResponse | null>(null);
  const [billSourceLabel, setBillSourceLabel] = useState('12 Monthly Bills (Live AI)');

  const selectedMeter = meters.find((m) => m.id === selectedMeterId) ?? meters[0];

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    try {
      const apiScenario = await analyzeCsvViaFastApi(file, intervals);
      if (apiScenario) {
        const saved = saveAnalysisReport(`CSV Analysis: ${file.name}`, file.name, apiScenario, {
          meterId: selectedMeter?.id ?? null,
          analysisSource: 'csv',
        });
        setActiveReportId(saved.id);
        setPreviewScenario(saved.scenario);
        setSourceName(file.name);
        return;
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `${err.code}: ${err.message}`
          : err instanceof Error
            ? err.message
            : 'Unable to analyze CSV file.'
      );
      return;
    }

    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      setError("CSV must contain a 'date,kwh' header and at least one daily row.");
      return;
    }

    const header = lines[0].toLowerCase().split(',').map((h) => h.trim());
    const dateIdx = header.indexOf('date');
    const kwhIdx = header.indexOf('kwh');

    if (dateIdx === -1 || kwhIdx === -1) {
      setError("Missing required columns: expected 'date' and 'kwh'.");
      return;
    }

    const parsed: ShowcasePoint[] = [];
    let validCount = 0;

    for (const row of lines.slice(1, 91)) {
      const cols = row.split(',').map((c) => c.trim());
      const date = cols[dateIdx] ?? '';
      const raw = cols[kwhIdx];
      const num = raw === '' || raw === undefined ? NaN : Number(raw);
      if (date && Number.isFinite(num) && num >= 0) {
        validCount++;
        parsed.push({ date, kwh: num, baseline: num });
      }
    }

    if (parsed.length === 0) {
      setError('No valid non-negative kWh rows found.');
      return;
    }

    const pct = `${((validCount / (lines.length - 1)) * 100).toFixed(1)}%`;
    const saved = saveCustomCsvReport(file.name, parsed, pct, selectedMeter?.id ?? null);
    setActiveReportId(saved.id);
    setPreviewScenario(saved.scenario);
    setSourceName(file.name);
  };

  const handleSaveSampleOrAuto = () => {
    if (inputMode === 'auto' && !autoMeterRef.trim()) {
      setError('Enter a Meter Reference ID for Automatic Fetch.');
      return;
    }
    setError(null);
    if (inputMode === 'auto') {
      const provider = selectedMeter?.utility ?? 'DESCO';
      const ref = autoMeterRef.trim();
      void analyzeAutoFetchViaFastApi(provider, ref, intervals)
        .then((apiScenario) => {
          if (apiScenario) {
            const saved = saveAnalysisReport(
              `Auto-Fetch: ${provider} (${ref})`,
              `auto_fetch_${provider}_${ref}.json`,
              apiScenario,
              { meterId: selectedMeter?.id ?? null, analysisSource: 'auto_fetch' }
            );
            setActiveReportId(saved.id);
            setPreviewScenario(saved.scenario);
          } else {
            const saved = saveScenarioReport(selectedScenario, selectedMeter?.id ?? null);
            setActiveReportId(saved.id);
            setPreviewScenario({
              ...saved.scenario,
              assessmentNote: `Auto-Fetched (${provider} / ${ref})`,
            });
          }
          setSourceName(`Automatic Fetch: ${provider} (${ref})`);
        })
        .catch((err) => {
          setError(
            err instanceof ApiError
              ? `${err.code}: ${err.message}`
              : err instanceof Error
                ? err.message
                : 'Automatic meter fetch failed.'
          );
        });
      return;
    }
    const saved = saveScenarioReport(selectedScenario, selectedMeter?.id ?? null);
    setActiveReportId(saved.id);
    setPreviewScenario(saved.scenario);
    setSourceName(saved.sourceName);
  };

  const handleBatchSyncAll = () => {
    setError(null);
    setBatchRunning(true);
    const targetMeters: HouseholdMeter[] =
      meters.length > 0
        ? meters
        : [
            {
              id: autoMeterRef.trim() || 'MTR-DHK-4092',
              label: 'Primary Meter',
              meterType: 'Prepaid Smart',
              utility: user?.utility || 'DESCO',
              appliances: 'Household appliances',
            },
          ];

    void fetchAllMetersSimultaneously(targetMeters, intervals)
      .then((batch) => {
        setBatchResult(batch);
        const first = batch.feeds[0];
        if (first) {
          setPreviewScenario(first.scenario);
          setSourceName(`Simultaneous Sync (${batch.feeds.length} meters in ${batch.totalLatencyMs}ms)`);
        }
      })
      .finally(() => {
        setBatchRunning(false);
      });
  };

  const handleSaveBatchReports = () => {
    if (!batchResult) return;
    let lastId: string | null = null;
    for (const feed of batchResult.feeds) {
      const saved = saveAnalysisReport(
        `Batch Sync: ${feed.label}`,
        `auto_fetch_${feed.utility}_${feed.meterId}.json`,
        feed.scenario,
        { meterId: feed.meterId, analysisSource: 'auto_fetch' }
      );
      lastId = saved.id;
    }
    if (lastId) setActiveReportId(lastId);
  };

  return (
    <DashboardLayout
      eyebrow="WORKSPACE / ANALYZE DATA"
      titleLines={[{ text: 'Analyze Your' }, { text: 'Electricity Bills.', indent: true }]}
      subtitle="Run live 12-month XGBoost + SHAP analysis on your monthly bills, upload daily smart-meter CSV logs, or sync household meters simultaneously—with reports saved straight to your workspace."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-12">
          <div className="space-y-6 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-4">
            <div className="grid grid-cols-2 border border-[var(--line-strong)] sm:grid-cols-4">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInputMode('bills');
                }}
                className={`cursor-pointer py-2 font-mono text-[10px] uppercase tracking-[0.06em] ${
                  inputMode === 'bills'
                    ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                    : 'bg-transparent text-[var(--color-fg)]'
                }`}
              >
                12 Bills (AI)
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInputMode('manual');
                }}
                className={`cursor-pointer border-l border-[var(--line-strong)] py-2 font-mono text-[10px] uppercase tracking-[0.06em] ${
                  inputMode === 'manual'
                    ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                    : 'bg-transparent text-[var(--color-fg)]'
                }`}
              >
                Daily CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInputMode('auto');
                }}
                className={`cursor-pointer border-t border-[var(--line-strong)] py-2 font-mono text-[10px] uppercase tracking-[0.06em] sm:border-l sm:border-t-0 ${
                  inputMode === 'auto'
                    ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                    : 'bg-transparent text-[var(--color-fg)]'
                }`}
              >
                Auto Fetch
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInputMode('batch');
                }}
                className={`cursor-pointer border-l border-t border-[var(--line-strong)] py-2 font-mono text-[10px] uppercase tracking-[0.06em] sm:border-t-0 ${
                  inputMode === 'batch'
                    ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                    : 'bg-transparent text-[var(--color-fg)]'
                }`}
              >
                Batch All
              </button>
            </div>

            <div>
              <label htmlFor="meter-select" className="lab-mono block text-[var(--color-fg-dim)]">
                HOUSEHOLD METER PROFILE
              </label>
              <select
                id="meter-select"
                value={selectedMeterId}
                onChange={(e) => setSelectedMeterId(e.target.value)}
                className="mt-2 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2.5 text-sm text-[var(--color-fg)]"
              >
                {meters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.utility})
                  </option>
                ))}
              </select>
            </div>

            {inputMode === 'bills' ? (
              <BillAnalyzerForm
                onResult={(result, label) => {
                  setBillResult(result);
                  setBillSourceLabel(label);
                  const saved = saveAnalysisReport(
                    label,
                    '12-month-bills.csv',
                    billAnalysisToScenario(result, label),
                    {
                      meterId: selectedMeter?.id ?? null,
                      analysisSource: 'bills_12m',
                      modelVersion: 'damini-bill-xgb-v1',
                    }
                  );
                  setActiveReportId(saved.id);
                  pushToast('success', '12-month live AI report saved to Analysis History.');
                }}
              />
            ) : (
              <>

                <div className="border border-[var(--line)] bg-[var(--color-base)] p-4">
                  <span className="lab-mono text-[var(--color-fg-dim)]">
                    ACTIVE CALENDAR CONTEXT ({intervals.length})
                  </span>
                  <ul className="mt-2 space-y-1 text-xs text-[var(--color-fg)]/85">
                    {intervals.slice(0, 3).map((i) => (
                      <li key={i.id}>
                        &bull; <strong className="uppercase">{i.type}</strong>: {i.startDate} &rarr;{' '}
                        {i.endDate}
                      </li>
                    ))}
                  </ul>
                </div>

                {inputMode === 'manual' ? (
                  <label className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-[var(--line-strong)] bg-[var(--color-base)] p-7 text-center hover:border-[#ff4500]">
                    <Upload className="mb-2 h-6 w-6 text-[#ff4500]" />
                    <span className="font-display text-sm font-semibold text-[var(--color-fg)]">
                      Upload CSV (date, kwh)
                    </span>
                    <input type="file" accept=".csv" onChange={handleFile} className="sr-only" />
                  </label>
                ) : inputMode === 'auto' ? (
                  <div className="space-y-3 border border-[var(--line)] bg-[var(--color-base)] p-4">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="h-4 w-4 text-[#ff4500]" />
                      <span className="lab-mono text-[var(--color-fg)]">AUTOMATIC METER FETCH</span>
                    </div>
                    <div>
                      <label htmlFor="ws-auto-id" className="lab-mono block text-[10px] text-[var(--color-fg-dim)]">
                        METER REFERENCE ID ({selectedMeter?.utility ?? 'DESCO'})
                      </label>
                      <input
                        id="ws-auto-id"
                        type="text"
                        value={autoMeterRef}
                        onChange={(e) => setAutoMeterRef(e.target.value)}
                        className="mt-1 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3 py-2 text-sm text-[var(--color-input-fg)]"
                      />
                    </div>
                    <p className="m-0 text-xs text-[var(--color-fg-dim)]">
                      Simulated/authorized telemetry feed in MVP. Portal passwords are never requested.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 border border-[var(--line)] bg-[var(--color-base)] p-4">
                    <div className="flex items-center gap-2">
                      <RefreshCw className={`h-4 w-4 text-[#ff4500] ${batchRunning ? 'animate-spin' : ''}`} />
                      <span className="lab-mono text-[var(--color-fg)]">
                        SIMULTANEOUS PARALLEL SYNC ({Math.max(1, meters.length)} METERS)
                      </span>
                    </div>
                    <p className="m-0 text-xs text-[var(--color-fg-dim)]">
                      Fetches telemetry for every household meter concurrently in parallel, applies active
                      context intervals, and lets you compare every meter day-by-day.
                    </p>
                    <SquaredButton
                      variant="flame"
                      onClick={handleBatchSyncAll}
                      disabled={batchRunning}
                      className="w-full"
                    >
                      <span>{batchRunning ? 'Fetching Simultaneously...' : 'Fetch All Meters Simultaneously'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </SquaredButton>

                    {batchResult && (
                      <div className="space-y-2 border-t border-[var(--line)] pt-3">
                        <p className="lab-mono text-[10px] text-[#15803d]">
                          COMPLETED IN {batchResult.totalLatencyMs}ms AT {batchResult.syncedAt}
                        </p>
                        {batchResult.feeds.map((feed) => (
                          <button
                            key={feed.meterId}
                            type="button"
                            onClick={() => {
                              setPreviewScenario(feed.scenario);
                              setSourceName(`${feed.label} (${feed.utility})`);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between border border-[var(--line)] bg-[var(--color-surface)] px-3 py-2 text-left text-xs hover:border-[#ff4500]"
                          >
                            <span className="font-semibold text-[var(--color-fg)]">{feed.label}</span>
                            <span className="font-mono text-[10px] text-[#ff4500]">
                              {feed.latencyMs}ms &bull; {feed.scenario.statusTone.toUpperCase()}
                            </span>
                          </button>
                        ))}
                        <SquaredButton variant="outline" onClick={handleSaveBatchReports} className="w-full">
                          <span>Save All Meter Reports to Postgres</span>
                        </SquaredButton>
                      </div>
                    )}
                  </div>
                )}

                {error && (
                  <div role="alert" className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-xs">
                    {error}
                  </div>
                )}

                <div className="space-y-2">
                  <span className="lab-mono block text-[var(--color-fg-dim)]">SAMPLE PROFILES</span>
                  <div className="grid gap-2">
                    {SCENARIO_IDS.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedScenario(id)}
                        className={`cursor-pointer border px-3 py-2 text-left text-xs font-semibold uppercase tracking-[0.05em] ${
                          selectedScenario === id
                            ? 'border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-base)]'
                            : 'border-[var(--line)] bg-[var(--color-base)] text-[var(--color-fg)]'
                        }`}
                      >
                        {SHOWCASE_SCENARIOS[id].label}
                      </button>
                    ))}
                  </div>
                </div>

                <SquaredButton variant="flame" onClick={handleSaveSampleOrAuto} className="w-full">
                  <span>
                    {inputMode === 'auto'
                      ? 'Auto-Fetch & Save Report'
                      : 'Generate & Save Report'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </SquaredButton>

                {activeReportId && (
                  <SquaredButton
                    variant="outline"
                    onClick={() => navigate(`/dashboard/reports/${activeReportId}`)}
                    className="w-full"
                  >
                    <span>Open Full Saved Report View</span>
                  </SquaredButton>
                )}
              </>
            )}
          </div>

          <div className="space-y-8 lg:col-span-8">
            {inputMode === 'bills' ? (
              <div className="space-y-4">
                <BillAnalysisResultView result={billResult} sourceLabel={billSourceLabel} />
                {billResult && activeReportId && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--line)] bg-[var(--color-surface)] p-4">
                    <span className="font-mono text-xs text-[var(--color-fg-dim)]">
                      Saved to your Analysis History — continue reviewing or export a utility packet:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <SquaredButton
                        variant="outline"
                        onClick={() => navigate(`/dashboard/reports/${activeReportId}`)}
                        className="[--button-046-padding:0.5em_0.9em]"
                      >
                        <span>Open Saved Report</span>
                      </SquaredButton>
                      <SquaredButton
                        variant="outline"
                        onClick={() => navigate('/dashboard/verification')}
                        className="[--button-046-padding:0.5em_0.9em]"
                      >
                        <span>Verify &amp; Export Packet</span>
                      </SquaredButton>
                      <SquaredButton
                        variant="outline"
                        onClick={() => navigate('/dashboard/peer-insights')}
                        className="[--button-046-padding:0.5em_0.9em]"
                      >
                        <span>Compare Peers</span>
                      </SquaredButton>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <XaiReportView sourceName={sourceName} scenario={previewScenario} />
                {batchResult && batchResult.feeds.length > 0 && (
                  <MultiMeterOverlayChart feeds={batchResult.feeds} />
                )}
                <DailyConsumptionCharts
                  title={sourceName}
                  series={previewScenario.series}
                  intervals={intervals}
                  onLogContextWindow={(startDate, endDate, type) =>
                    addInterval({
                      type,
                      startDate,
                      endDate,
                      note: 'Logged from Analyzer daily breakdown chart',
                    })
                  }
                />
              </>
            )}
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
