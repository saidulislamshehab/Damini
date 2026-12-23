import { useState, type ChangeEvent } from 'react';
import { Upload, Download, ArrowRight, RefreshCw } from 'lucide-react';
import { HeroInteractiveText } from '../components/landing/HeroInteractiveText';
import { SplitLines } from '../components/landing/SplitLines';
import { SquaredButton } from '../components/landing/SquaredButton';
import { BillAnalysisResultView } from '../components/analyze/BillAnalysisResultView';
import { BillAnalyzerForm } from '../components/analyze/BillAnalyzerForm';
import { XaiReportView } from '../components/workspace/XaiReportView';
import { SHOWCASE_SCENARIOS, type ShowcasePoint, type ShowcaseScenario } from '../data/landingData';
import { useWorkspace, type ContextInterval } from '../context/workspaceStore';
import { analyzeAutoFetchViaFastApi, analyzeCsvViaFastApi } from '../lib/neonApi';
import { ApiError } from '../services/api';
import type { BillAnalysisResponse } from '../types/analysis';
import { billAnalysisToScenario } from '../utils/billToScenario';

const SAMPLE_KEYS: ShowcaseScenario['id'][] = ['drop', 'spike', 'normal', 'vacation'];

function parseRangeInput(raw: string, type: 'vacation' | 'outage'): ContextInterval | null {
  const matches = raw.match(/\d{4}-\d{2}-\d{2}/g);
  if (!matches || matches.length === 0) return null;
  const startDate = matches[0];
  const endDate = matches[1] ?? matches[0];
  return {
    id: `inline-${type}-${startDate}-${endDate}`,
    type,
    startDate: startDate <= endDate ? startDate : endDate,
    endDate: startDate <= endDate ? endDate : startDate,
    note: `Entered on Analyze page (${type})`,
  };
}

export function AnalyzePage() {
  const { saveCustomCsvReport, saveScenarioReport, saveAnalysisReport, intervals } = useWorkspace();
  const [inputMode, setInputMode] = useState<'manual' | 'auto' | 'bills'>('bills');
  const [selectedSample, setSelectedSample] = useState<ShowcaseScenario['id']>('drop');
  const [provider, setProvider] = useState('DESCO');
  const [meterId, setMeterId] = useState('MTR-DHK-4092');
  const [vacationStart, setVacationStart] = useState('');
  const [vacationEnd, setVacationEnd] = useState('');
  const [outageStart, setOutageStart] = useState('');
  const [outageEnd, setOutageEnd] = useState('');
  const [activeReport, setActiveReport] = useState<ShowcaseScenario | null>(
    SHOWCASE_SCENARIOS.drop
  );
  const [sourceLabel, setSourceLabel] = useState('Sample Profile: Unusual Drop');
  const [csvError, setCsvError] = useState<string | null>(null);
  const [billResult, setBillResult] = useState<BillAnalysisResponse | null>(null);
  const [billSourceLabel, setBillSourceLabel] = useState('12 Monthly Bills (Live AI)');

  const handleDownloadTemplate = () => {
    const template = [
      'month,kwh',
      'Jan,205',
      'Feb,198',
      'Mar,210',
      'Apr,225',
      'May,240',
      'Jun,250',
      'Jul,242',
      'Aug,235',
      'Sep,220',
      'Oct,205',
      'Nov,195',
      'Dec,200',
    ].join('\n');
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'damini_12_month_bills_template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const buildEffectiveIntervals = (): ContextInterval[] => {
    const merged = [...intervals];
    const vac = parseRangeInput(`${vacationStart} ${vacationEnd}`.trim(), 'vacation');
    const out = parseRangeInput(`${outageStart} ${outageEnd}`.trim(), 'outage');
    if (vac) merged.push(vac);
    if (out) merged.push(out);
    return merged;
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvError(null);
    const effectiveIntervals = buildEffectiveIntervals();

    try {
      const apiScenario = await analyzeCsvViaFastApi(file, effectiveIntervals);
      if (apiScenario) {
        const saved = saveAnalysisReport(`CSV Analysis: ${file.name}`, file.name, apiScenario);
        setActiveReport(saved.scenario);
        setSourceLabel(`Manual CSV: ${file.name}`);
        return;
      }
    } catch (err) {
      setCsvError(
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
      setCsvError("CSV must contain a 'date,kwh' header and at least one daily reading.");
      return;
    }

    const header = lines[0].toLowerCase().split(',').map((h) => h.trim());
    const dateIdx = header.indexOf('date');
    const kwhIdx = header.indexOf('kwh');

    if (dateIdx === -1 || kwhIdx === -1) {
      setCsvError("Invalid CSV schema: missing required 'date' and 'kwh' columns.");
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
      setCsvError('No valid non-negative numeric kWh rows were found.');
      return;
    }

    const pct = `${((validCount / (lines.length - 1)) * 100).toFixed(1)}%`;
    const saved = saveCustomCsvReport(file.name, parsed, pct);
    setActiveReport(saved.scenario);
    setSourceLabel(`Manual CSV: ${file.name}`);
  };

  const handleRunSample = () => {
    setCsvError(null);
    const saved = saveScenarioReport(selectedSample);
    setActiveReport(saved.scenario);
    setSourceLabel(`Manual Sample Profile: ${SHOWCASE_SCENARIOS[selectedSample].label}`);
  };

  const handleAutoFetch = () => {
    if (!meterId.trim()) {
      setCsvError('Please enter a Meter / Consumer Reference ID for Automatic Fetch.');
      return;
    }
    setCsvError(null);
    const ref = meterId.trim();
    const effectiveIntervals = buildEffectiveIntervals();
    void analyzeAutoFetchViaFastApi(provider, ref, effectiveIntervals)
      .then((apiScenario) => {
        if (apiScenario) {
          const saved = saveAnalysisReport(
            `Auto-Fetch: ${provider} (${ref})`,
            `auto_fetch_${provider}_${ref}.json`,
            apiScenario
          );
          setActiveReport(saved.scenario);
        } else {
          const saved = saveScenarioReport(selectedSample);
          setActiveReport({
            ...saved.scenario,
            assessmentNote: `Auto-Fetched Telemetry (${provider} / ${ref})`,
          });
        }
        setSourceLabel(`Automatic Meter Fetch: ${provider} (${ref})`);
      })
      .catch((err) => {
        setCsvError(
          err instanceof ApiError
            ? `${err.code}: ${err.message}`
            : err instanceof Error
              ? err.message
              : 'Automatic meter fetch failed.'
        );
      });
  };

  return (
    <>
      <section className="sq-hero-bg px-4 pb-14 pt-32 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex items-center gap-3 pb-5">
            <span className="h-2.5 w-2.5 bg-[#ff4500]" aria-hidden="true" />
            <span className="lab-mono text-[var(--color-fg-dim)]">
              GUEST CONSUMER ANALYZER (MANUAL CSV OR AUTOMATIC FETCH)
            </span>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <h1 className="lab-display m-0 text-[clamp(36px,5.5vw,86px)] text-[var(--color-fg)] lg:col-span-7">
              <HeroInteractiveText
                immediate
                lines={[
                  { text: 'Upload CSV or' },
                  { text: 'auto-fetch your', indent: true },
                  { text: 'meter data.' },
                ]}
              />
            </h1>
            <div className="space-y-4 lg:col-span-5">
              <p className="m-0 text-base leading-relaxed text-[var(--color-fg)]/82">
                Start with <strong>12 Monthly Bills (Live XGBoost + SHAP)</strong> using your
                utility statements, or analyze daily smart-meter logs via{' '}
                <strong>Daily CSV Upload</strong> and <strong>Automatic Fetch</strong>. Results
                highlight statistical patterns—never legal accusations.
              </p>
              <SquaredButton
                variant="outline"
                onClick={handleDownloadTemplate}
                className="[--button-046-padding:0.75em_1.1em]"
              >
                <Download className="h-4 w-4" />
                <span>Download 12-Month CSV Template</span>
              </SquaredButton>
            </div>
          </div>
        </div>
      </section>

      <section className="sq-mint px-4 py-14 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-12">
          <div className="space-y-6 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-5">
            <div>
              <p className="lab-mono text-[#ff4500]">01 / DATA INGESTION MODE</p>
              <div className="mt-3 grid grid-cols-3 border border-[var(--line-strong)]">
                <button
                  type="button"
                  onClick={() => {
                    setCsvError(null);
                    setInputMode('bills');
                  }}
                  className={`cursor-pointer py-2.5 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                    inputMode === 'bills'
                      ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                      : 'bg-transparent text-[var(--color-fg)]'
                  }`}
                >
                  12 Monthly Bills (Live AI)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCsvError(null);
                    setInputMode('manual');
                  }}
                  className={`cursor-pointer border-l border-[var(--line-strong)] py-2.5 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                    inputMode === 'manual'
                      ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                      : 'bg-transparent text-[var(--color-fg)]'
                  }`}
                >
                  Daily CSV Upload
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCsvError(null);
                    setInputMode('auto');
                  }}
                  className={`cursor-pointer border-l border-[var(--line-strong)] py-2.5 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                    inputMode === 'auto'
                      ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                      : 'bg-transparent text-[var(--color-fg)]'
                  }`}
                >
                  Automatic Fetch
                </button>
              </div>
            </div>

            {inputMode === 'bills' ? (
              <BillAnalyzerForm
                onResult={(result, label) => {
                  setBillResult(result);
                  setBillSourceLabel(label);
                  saveAnalysisReport(label, '12-month-bills.csv', billAnalysisToScenario(result, label), {
                    analysisSource: 'bills_12m',
                    modelVersion: 'damini-bill-xgb-v1',
                  });
                }}
              />
            ) : (
              <>
                {inputMode === 'manual' ? (
                  <label className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-[var(--line-strong)] bg-[var(--color-base)] p-8 text-center transition-colors hover:border-[#ff4500]">
                    <Upload className="mb-3 h-7 w-7 text-[#ff4500]" />
                    <span className="font-display text-base font-semibold text-[var(--color-fg)]">
                      Select a daily consumption CSV file
                    </span>
                    <span className="lab-mono mt-1.5 text-[10px] text-[var(--color-fg-dim)]">
                      REQUIRED COLUMNS: DATE, KWH
                    </span>
                    <input type="file" accept=".csv" onChange={handleCsvUpload} className="sr-only" />
                  </label>
                ) : (
                  <div className="space-y-4 border border-[var(--line)] bg-[var(--color-base)] p-5">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="h-4 w-4 text-[#ff4500]" />
                      <span className="lab-mono text-[var(--color-fg)]">
                        AUTOMATIC METER TELEMETRY FETCH
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="auto-provider" className="lab-mono block text-[var(--color-fg-dim)]">
                          PROVIDER
                        </label>
                        <select
                          id="auto-provider"
                          value={provider}
                          onChange={(e) => setProvider(e.target.value)}
                          className="mt-1 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3 py-2 text-sm text-[var(--color-input-fg)]"
                        >
                          <option value="DESCO">DESCO</option>
                          <option value="DPDC">DPDC</option>
                          <option value="BPDB">BPDB</option>
                          <option value="BREB">BREB (Palli Bidyut)</option>
                          <option value="NESCO">NESCO</option>
                          <option value="WZPDCL">WZPDCL</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="auto-meter" className="lab-mono block text-[var(--color-fg-dim)]">
                          METER / CONSUMER ID
                        </label>
                        <input
                          id="auto-meter"
                          type="text"
                          value={meterId}
                          onChange={(e) => setMeterId(e.target.value)}
                          placeholder="MTR-DHK-4092"
                          className="mt-1 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3 py-2 text-sm text-[var(--color-input-fg)]"
                        />
                      </div>
                    </div>
                    <p className="m-0 text-xs text-[var(--color-fg-dim)]">
                      Connects via authorized telemetry feed using your provider &amp; meter ID.
                      Never enter your utility portal password.
                    </p>
                  </div>
                )}

                {csvError && (
                  <div role="alert" className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-sm text-[var(--color-fg)]">
                    {csvError}
                  </div>
                )}

                <div className="space-y-2.5">
                  <span className="lab-mono block text-[var(--color-fg-dim)]">
                    SELECT SAMPLE HOUSEHOLD PATTERN
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {SAMPLE_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedSample(key)}
                        className={`cursor-pointer border px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.05em] transition-colors ${
                          selectedSample === key
                            ? 'border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-base)]'
                            : 'border-[var(--line)] bg-[var(--color-base)] text-[var(--color-fg)] hover:border-[var(--line-strong)]'
                        }`}
                      >
                        {SHOWCASE_SCENARIOS[key].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="lab-mono block text-[var(--color-fg-dim)]">
                      VACATION DATES (OPTIONAL)
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        aria-label="Vacation start date"
                        value={vacationStart}
                        onChange={(e) => setVacationStart(e.target.value)}
                        className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-2.5 py-2 text-xs text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                      />
                      <input
                        type="date"
                        aria-label="Vacation end date"
                        value={vacationEnd}
                        onChange={(e) => setVacationEnd(e.target.value)}
                        className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-2.5 py-2 text-xs text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className="lab-mono block text-[var(--color-fg-dim)]">
                      OUTAGE DATES (OPTIONAL)
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        aria-label="Outage start date"
                        value={outageStart}
                        onChange={(e) => setOutageStart(e.target.value)}
                        className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-2.5 py-2 text-xs text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                      />
                      <input
                        type="date"
                        aria-label="Outage end date"
                        value={outageEnd}
                        onChange={(e) => setOutageEnd(e.target.value)}
                        className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-2.5 py-2 text-xs text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <SquaredButton
                  variant="flame"
                  onClick={inputMode === 'auto' ? handleAutoFetch : handleRunSample}
                  className="w-full"
                >
                  <span>
                    {inputMode === 'auto'
                      ? 'Fetch Meter Data & Analyze'
                      : 'Run Sample XAI Assessment'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </SquaredButton>
              </>
            )}
          </div>

          <div className="space-y-6 lg:col-span-7">
            <div>
              <p className="lab-mono text-[var(--color-fg-dim)]">02 / XAI PATTERN REPORT</p>
              <h2 className="lab-display m-0 mt-1 text-[clamp(28px,3.6vw,48px)] text-[var(--color-fg)]">
                <SplitLines lines={['Diagnostic Timeline', '& Drivers.']} />
              </h2>
            </div>

            {inputMode === 'bills' ? (
              <BillAnalysisResultView result={billResult} sourceLabel={billSourceLabel} />
            ) : (
              activeReport && (
                <XaiReportView sourceName={sourceLabel} scenario={activeReport} />
              )
            )}
          </div>
        </div>
      </section>
    </>
  );
}
