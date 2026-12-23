import { useCallback, useEffect, useState } from 'react';
import { Activity, Cpu, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { FASTAPI_URL } from '../../lib/neonConfig';
import { useTheme } from '../../context/themeStore';

interface SimWorkerInfo {
  status: string;
  last_heartbeat_at: string | null;
  last_tick_at: string | null;
  next_tick_at: string | null;
  last_inference_at: string | null;
  last_error: string | null;
  ticks_completed: number;
  readings_generated: number;
  inferences_completed: number;
}

interface SimMeterInfo {
  id: string;
  label: string;
  utility: string;
  scenario: string;
  bootstrapped: boolean;
}

interface SimStatusResponse {
  connected: boolean;
  simulation_enabled?: boolean;
  interval_minutes?: number;
  timezone?: string;
  worker: SimWorkerInfo | null;
  meters: SimMeterInfo[];
}

interface MlStatusResponse {
  ready: boolean;
  model_version: string;
  feature_version: string;
  feature_count: number;
  feature_order_valid: boolean;
  error?: string | null;
}

interface SimReading {
  timestamp_utc: string;
  interval_kwh: number | null;
  power_on: boolean;
  is_missing: boolean;
  data_source: string;
  scenario: string;
}

interface SimAnalysis {
  id: string;
  created_at: string;
  model_version: string;
  feature_version: string;
  input_window_start: string;
  input_window_end: string;
  monthly_input: number[];
  month_labels: string[];
  risk_band: 'low' | 'moderate' | 'high' | null;
  classification: string | null;
  summary: string;
  reasons: Array<{ feature: string; label: string; impact: number }>;
  notes: Array<{ code: string; text: string }>;
  peer_reference: number[];
  data_completeness: number;
  is_provisional: boolean;
  inference_status: string;
  explanation_status: string;
  source_type: string;
}

function formatDhakaTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      timeZone: 'Asia/Dhaka',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export function SimulationLivePanel() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [status, setStatus] = useState<SimStatusResponse | null>(null);
  const [mlStatus, setMlStatus] = useState<MlStatusResponse | null>(null);
  const [selectedMeterId, setSelectedMeterId] = useState<string>('');
  const [readings, setReadings] = useState<SimReading[]>([]);
  const [analyses, setAnalyses] = useState<SimAnalysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMeterDetails = useCallback(async (meterId: string) => {
    if (!meterId) return;
    const [rRes, aRes] = await Promise.all([
      fetch(`${FASTAPI_URL}/api/v1/simulation/meters/${encodeURIComponent(meterId)}/readings?limit=48`),
      fetch(`${FASTAPI_URL}/api/v1/simulation/meters/${encodeURIComponent(meterId)}/analyses?limit=5`),
    ]);
    if (rRes.ok) {
      const rJson = (await rRes.json()) as { readings?: SimReading[] };
      setReadings(rJson.readings ?? []);
    }
    if (aRes.ok) {
      const aJson = (await aRes.json()) as { analyses?: SimAnalysis[] };
      setAnalyses(aJson.analyses ?? []);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, mRes] = await Promise.all([
        fetch(`${FASTAPI_URL}/api/v1/simulation/status`),
        fetch(`${FASTAPI_URL}/api/v1/ml/status`),
      ]);
      if (!sRes.ok) throw new Error(`FastAPI returned HTTP ${sRes.status}`);
      const sJson = (await sRes.json()) as SimStatusResponse;
      setStatus(sJson);
      if (mRes.ok) {
        setMlStatus((await mRes.json()) as MlStatusResponse);
      }
      const nextMeter = selectedMeterId || sJson.meters[0]?.id || '';
      if (nextMeter && nextMeter !== selectedMeterId) {
        setSelectedMeterId(nextMeter);
      }
      if (nextMeter) {
        await loadMeterDetails(nextMeter);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (Ensure FastAPI is running on ${FASTAPI_URL})`
          : 'Unable to reach live ML simulation backend.'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedMeterId, loadMeterDetails]);

  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;
    void refreshAll();
  }, [refreshAll]);

  const handleSelectMeter = (id: string) => {
    setSelectedMeterId(id);
    void loadMeterDetails(id);
  };

  const handleTriggerTick = async () => {
    setTriggering(true);
    setError(null);
    try {
      const res = await fetch(`${FASTAPI_URL}/api/v1/simulation/trigger`, { method: 'POST' });
      if (!res.ok) throw new Error(`Trigger failed (${res.status})`);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation trigger failed.');
    } finally {
      setTriggering(false);
    }
  };

  const latestAnalysis = analyses[0] ?? null;

  const readingChartData = readings.map((r) => ({
    time: formatDhakaTime(r.timestamp_utc),
    kwh: r.is_missing ? null : r.interval_kwh,
    powerOff: r.power_on ? 0 : 0.01,
  }));

  const monthlyChartData = latestAnalysis
    ? latestAnalysis.month_labels.map((label, idx) => ({
        month: label,
        consumption: latestAnalysis.monthly_input[idx] ?? 0,
        peer: latestAnalysis.peer_reference[idx] ?? 0,
      }))
    : [];

  return (
    <div className="space-y-6 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 bg-[#ff4500] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white">
              <Cpu className="h-3.5 w-3.5" />
              SIMULATED DATA — DEMO MODE
            </span>
            <span className="lab-mono border border-[var(--line-strong)] px-2 py-0.5 text-[10px] text-[var(--color-fg)]">
              ML: {mlStatus ? (mlStatus.ready ? `${mlStatus.model_version} READY` : 'NOT READY') : 'CHECKING'}
            </span>
            {status?.worker && (
              <span className="lab-mono border border-[var(--line)] px-2 py-0.5 text-[10px] text-[#15803d]">
                WORKER: {status.worker.status.toUpperCase()}
              </span>
            )}
          </div>
          <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--color-fg)]">
            Live 10-Minute Simulation &amp; XGBoost + SHAP Monitoring
          </h2>
          <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
            Real XGBoost (12 monthly kWh, 16 features) + SHAP TreeExplainer running on persistent Neon
            PostgreSQL simulated meter feeds. Not official DESCO/DPDC/BPDB/BREB/NESCO/WZPDCL telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--line-strong)] px-3 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#ff4500] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleTriggerTick()}
            disabled={triggering}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-[#ff4500] bg-[#ff4500] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-white hover:bg-[#e03d00] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{triggering ? 'Running Tick...' : 'Run 10-Min Tick Now'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-xs text-[var(--color-fg)]">
          {error}
        </div>
      )}

      {status?.worker && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-[var(--line)] bg-[var(--color-base)] p-4">
            <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">LAST GENERATED TICK</span>
            <p className="mt-1 font-mono text-sm font-semibold text-[var(--color-fg)]">
              {formatDhakaTime(status.worker.last_tick_at)}
            </p>
          </div>
          <div className="border border-[var(--line)] bg-[var(--color-base)] p-4">
            <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">NEXT SCHEDULED TICK</span>
            <p className="mt-1 font-mono text-sm font-semibold text-[var(--color-fg)]">
              {formatDhakaTime(status.worker.next_tick_at)}
            </p>
          </div>
          <div className="border border-[var(--line)] bg-[var(--color-base)] p-4">
            <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">READINGS PERSISTED</span>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--color-fg)]">
              {status.worker.readings_generated}
            </p>
          </div>
          <div className="border border-[var(--line)] bg-[var(--color-base)] p-4">
            <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">REAL ML INFERENCES</span>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--color-fg)]">
              {status.worker.inferences_completed}
            </p>
          </div>
        </div>
      )}

      {status && status.meters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">DEMO METER:</span>
          {status.meters.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelectMeter(m.id)}
              className={`cursor-pointer border px-3 py-1.5 font-mono text-[11px] ${
                selectedMeterId === m.id
                  ? 'border-[#ff4500] bg-[#ff4500] text-white'
                  : 'border-[var(--line)] bg-[var(--color-base)] text-[var(--color-fg)] hover:border-[#ff4500]'
              }`}
            >
              {m.label} ({m.scenario})
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="border border-[var(--line)] bg-[var(--color-base)] p-5 lg:col-span-5">
          <div className="mb-3 flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#ff4500]" />
            <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
              10-MINUTE INTERVAL READINGS ({readings.length})
            </span>
          </div>
          {readingChartData.length === 0 ? (
            <p className="py-12 text-center text-xs text-[var(--color-fg-dim)]">
              Click Refresh or Run 10-Min Tick Now to load simulated interval readings.
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={readingChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={isDark ? 'rgba(238,236,231,0.08)' : 'rgba(20,20,18,0.08)'} vertical={false} />
                  <XAxis dataKey="time" minTickGap={24} interval="preserveStartEnd" tick={{ fontSize: 9, fill: isDark ? '#a1a69b' : '#686560' }} />
                  <YAxis tick={{ fontSize: 9, fill: isDark ? '#a1a69b' : '#686560' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="kwh" name="Interval kWh" stroke="#ff4500" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="border border-[var(--line)] bg-[var(--color-base)] p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
              LATEST 12-MONTH XGBOOST + SHAP ANALYSIS
            </span>
            {latestAnalysis && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`lab-mono px-2 py-0.5 text-[10px] font-bold uppercase ${
                    latestAnalysis.risk_band === 'high'
                      ? 'bg-[#ff4500] text-white'
                      : latestAnalysis.risk_band === 'moderate'
                        ? 'border border-[#ff4500] text-[#ff4500]'
                        : 'border border-[#15803d] text-[#15803d]'
                  }`}
                >
                  RISK: {latestAnalysis.risk_band ?? 'N/A'}
                </span>
                <span className="lab-mono border border-[var(--line)] px-2 py-0.5 text-[10px] text-[var(--color-fg-dim)]">
                  {latestAnalysis.is_provisional ? 'PROVISIONAL (PROJECTED)' : 'FINAL 12M ACTUALS'}
                </span>
              </div>
            )}
          </div>

          {!latestAnalysis ? (
            <p className="py-12 text-center text-xs text-[var(--color-fg-dim)]">
              No persisted ML inference found yet for this meter.
            </p>
          ) : (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-[var(--color-fg)]">{latestAnalysis.summary}</p>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke={isDark ? 'rgba(238,236,231,0.08)' : 'rgba(20,20,18,0.08)'} vertical={false} />
                    <XAxis dataKey="month" minTickGap={16} tick={{ fontSize: 9, fill: isDark ? '#a1a69b' : '#686560' }} />
                    <YAxis tick={{ fontSize: 9, fill: isDark ? '#a1a69b' : '#686560' }} unit=" kWh" />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Bar dataKey="consumption" name="Monthly kWh" fill="#ff4500" />
                    <Bar dataKey="peer" name="Dataset Peer Band" fill={isDark ? '#6f7468' : '#141412'} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {latestAnalysis.reasons.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--line)] pt-3">
                  <p className="lab-mono text-[10px] text-[#ff4500]">SHAP EXPLANATION DRIVERS</p>
                  {latestAnalysis.reasons.map((r) => (
                    <p key={r.feature} className="m-0 text-xs text-[var(--color-fg)]">
                      &bull; {r.label} <span className="font-mono text-[10px] text-[var(--color-fg-dim)]">(+{r.impact})</span>
                    </p>
                  ))}
                </div>
              )}

              <div className="flex items-start gap-2 border-t border-[var(--line)] pt-3 text-[11px] text-[var(--color-fg-dim)]">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff4500]" />
                <span>
                  Screening aid only — never proof of theft. Peer bands derive from the SGCC dataset, not
                  local Bangladeshi neighborhoods. Completeness: {latestAnalysis.data_completeness.toFixed(1)}%.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
