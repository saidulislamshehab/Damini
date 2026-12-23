import type { SealedLiveQuery } from '@neon/realtime/client';
import { SHOWCASE_SCENARIOS, type ShowcaseScenario } from '../data/landingData';
import type {
  ContextInterval,
  ContextIntervalType,
  DashboardNotification,
  DateFormatOption,
  DateRangeOption,
  HouseholdMeter,
  SavedReport,
  UserPreferences,
  UserProfile,
} from '../context/workspaceStore';
import {
  ApiError,
  analyzeAutoFetchRaw,
  analyzeCsvRaw,
  fetchHealth,
  isMockApiEnabled,
} from '../services/api';
import type { BackendAnalysisResponse, ContextIntervalInput, UtilityProvider } from '../types/analysis';
import { NEON_FUNCTION_URL } from './neonConfig';

export interface PostgresProfileRow {
  user_id: string;
  name: string;
  email: string;
  city: string;
  utility: string;
  meter_number: string;
  updated_at: string;
}

export interface PostgresMeterRow {
  id: string;
  user_id: string;
  label: string;
  meter_type: string;
  utility: string;
  appliances: string;
  meter_number?: string;
  is_primary?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface PostgresIntervalRow {
  id: string;
  user_id: string;
  interval_type: string;
  start_date: string;
  end_date: string;
  note: string;
  meter_id?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface PostgresReportRow {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  source_name: string;
  scenario_json: ShowcaseScenario;
  meter_id?: string | null;
  analysis_source?: string;
  risk_category?: string;
  model_version?: string;
  status?: string;
  updated_at?: string;
}

export interface PostgresNotificationRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export interface PostgresPreferencesRow {
  user_id: string;
  date_format: string;
  default_date_range: string;
  email_notifications: boolean;
  review_alerts: boolean;
  report_alerts: boolean;
  meter_alerts: boolean;
  updated_at: string;
}

export interface DashboardSummaryResponse {
  range: string;
  startDate: string | null;
  endDate: string | null;
  hasConsumptionData: boolean;
  dataPointCount: number;
  totalKwh: number | null;
  avgDailyKwh: number | null;
  maxKwh: number | null;
  minKwh: number | null;
  registeredMeters: number;
  totalAnalyses: number;
  requiresReview: number;
  latestAnalysisDate: string | null;
  dailySeries: Array<{ date: string; kwh: number }>;
}

export interface DashboardActivityItem {
  id: string;
  category: 'report' | 'meter' | 'context' | 'notification';
  title: string;
  timestamp: string;
  link: string;
  tone: string;
}

export interface SealedWorkspaceQueries {
  meters: SealedLiveQuery<PostgresMeterRow>;
  intervals: SealedLiveQuery<PostgresIntervalRow>;
  reports: SealedLiveQuery<PostgresReportRow>;
}

const VALID_INTERVAL_TYPES_SET = new Set<ContextIntervalType>([
  'vacation',
  'temporary_absence',
  'load_shedding',
  'outage',
  'maintenance',
  'other',
]);

export function mapMeterRow(row: PostgresMeterRow): HouseholdMeter {
  return {
    id: row.id,
    label: row.label,
    meterType: row.meter_type === 'Postpaid Digital' ? 'Postpaid Digital' : 'Prepaid Smart',
    utility: row.utility,
    appliances: row.appliances,
    meterNumber: row.meter_number ?? '',
    isPrimary: Boolean(row.is_primary),
    createdAt: row.created_at,
  };
}

export function mapIntervalRow(row: PostgresIntervalRow): ContextInterval {
  const safeType: ContextIntervalType = VALID_INTERVAL_TYPES_SET.has(
    row.interval_type as ContextIntervalType
  )
    ? (row.interval_type as ContextIntervalType)
    : 'other';
  return {
    id: row.id,
    type: safeType,
    startDate: row.start_date,
    endDate: row.end_date,
    note: row.note,
    meterId: row.meter_id ?? null,
  };
}

export function mapReportRow(row: PostgresReportRow): SavedReport {
  const safeStatus =
    row.status === 'reviewed' || row.status === 'needs_review' || row.status === 'archived'
      ? row.status
      : 'completed';
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    sourceName: row.source_name,
    scenario: row.scenario_json,
    meterId: row.meter_id ?? null,
    analysisSource: row.analysis_source ?? 'csv',
    riskCategory: row.risk_category ?? row.scenario_json?.statusTone ?? 'normal',
    modelVersion: row.model_version ?? '',
    status: safeStatus,
  };
}

export function mapNotificationRow(row: PostgresNotificationRow): DashboardNotification {
  const safeType =
    row.type === 'analysis_complete' ||
    row.type === 'review_required' ||
    row.type === 'report_saved' ||
    row.type === 'meter_registered' ||
    row.type === 'meter_updated'
      ? row.type
      : 'report_saved';
  return {
    id: row.id,
    type: safeType,
    title: row.title,
    message: row.message,
    link: row.link || '',
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

export function mapPreferencesRow(row: PostgresPreferencesRow): UserPreferences {
  const dateFormat: DateFormatOption =
    row.date_format === 'DD/MM/YYYY' || row.date_format === 'DD MMM YYYY'
      ? row.date_format
      : 'YYYY-MM-DD';
  const defaultDateRange: DateRangeOption =
    row.default_date_range === '7d' ||
    row.default_date_range === '90d' ||
    row.default_date_range === '6m' ||
    row.default_date_range === '12m'
      ? row.default_date_range
      : '30d';
  return {
    dateFormat,
    defaultDateRange,
    emailNotifications: Boolean(row.email_notifications),
    reviewAlerts: row.review_alerts !== false,
    reportAlerts: row.report_alerts !== false,
    meterAlerts: row.meter_alerts !== false,
  };
}

async function callNeonFunction<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  if (!NEON_FUNCTION_URL) {
    throw new Error('VITE_NEON_FUNCTION_URL is not configured.');
  }
  const response = await fetch(`${NEON_FUNCTION_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((payload as { error?: string }).error || `Request failed (${response.status})`);
  }
  return payload as T;
}

export async function fetchWorkspaceSnapshot(token: string) {
  return callNeonFunction<{
    user: { userId: string; email: string; name: string };
    profile: PostgresProfileRow | null;
    meters: PostgresMeterRow[];
    intervals: PostgresIntervalRow[];
    reports: PostgresReportRow[];
    notifications?: PostgresNotificationRow[];
    unreadNotifications?: number;
    preferences?: PostgresPreferencesRow;
  }>('/api/workspace', token, { method: 'GET' });
}

export async function fetchDashboardSummaryApi(
  token: string,
  params: { range?: string; startDate?: string; endDate?: string; meterId?: string } = {}
) {
  const qs = new URLSearchParams();
  if (params.range) qs.set('range', params.range);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.meterId) qs.set('meterId', params.meterId);
  return callNeonFunction<DashboardSummaryResponse>(
    `/api/dashboard/summary${qs.toString() ? `?${qs.toString()}` : ''}`,
    token,
    { method: 'GET' }
  );
}

export async function fetchDashboardActivityApi(token: string) {
  return callNeonFunction<{ activities: DashboardActivityItem[] }>('/api/dashboard/activity', token, {
    method: 'GET',
  });
}

export async function upsertProfileApi(token: string, profile: Partial<UserProfile>) {
  return callNeonFunction<{ profile: PostgresProfileRow; txid: string }>('/api/profile', token, {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
}

export async function upsertPreferencesApi(token: string, prefs: Partial<UserPreferences>) {
  return callNeonFunction<{ preferences: PostgresPreferencesRow; txid: string }>('/api/preferences', token, {
    method: 'PUT',
    body: JSON.stringify(prefs),
  });
}

export async function createMeterApi(token: string, meter: Omit<HouseholdMeter, 'id'> & { id?: string }) {
  return callNeonFunction<{ meter: PostgresMeterRow; txid: string }>('/api/meters', token, {
    method: 'POST',
    body: JSON.stringify(meter),
  });
}

export async function updateMeterApi(token: string, id: string, meter: Omit<HouseholdMeter, 'id'>) {
  return callNeonFunction<{ meter: PostgresMeterRow; txid: string }>(`/api/meters/${id}`, token, {
    method: 'PUT',
    body: JSON.stringify(meter),
  });
}

export async function setPrimaryMeterApi(token: string, id: string) {
  return callNeonFunction<{ meter: PostgresMeterRow; txid: string }>(`/api/meters/${id}/primary`, token, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function deleteMeterApi(token: string, id: string) {
  return callNeonFunction<{ ok: boolean; id: string; txid: string }>(`/api/meters/${id}`, token, {
    method: 'DELETE',
  });
}

export async function createIntervalApi(token: string, interval: Omit<ContextInterval, 'id'> & { id?: string }) {
  return callNeonFunction<{ interval: PostgresIntervalRow; txid: string }>('/api/intervals', token, {
    method: 'POST',
    body: JSON.stringify(interval),
  });
}

export async function updateIntervalApi(token: string, id: string, interval: Omit<ContextInterval, 'id'>) {
  return callNeonFunction<{ interval: PostgresIntervalRow; txid: string }>(`/api/intervals/${id}`, token, {
    method: 'PUT',
    body: JSON.stringify(interval),
  });
}

export async function deleteIntervalApi(token: string, id: string) {
  return callNeonFunction<{ ok: boolean; id: string; txid: string }>(`/api/intervals/${id}`, token, {
    method: 'DELETE',
  });
}

export async function createReportApi(
  token: string,
  report: {
    id?: string;
    title: string;
    createdAt?: string;
    sourceName: string;
    scenario: ShowcaseScenario;
    meterId?: string | null;
    analysisSource?: string;
    riskCategory?: string;
    modelVersion?: string;
    status?: string;
  }
) {
  return callNeonFunction<{ report: PostgresReportRow; txid: string }>('/api/reports', token, {
    method: 'POST',
    body: JSON.stringify(report),
  });
}

export async function updateReportApi(
  token: string,
  id: string,
  patch: { title: string; status?: string; meterId?: string | null }
) {
  return callNeonFunction<{ report: PostgresReportRow; txid: string }>(`/api/reports/${id}`, token, {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export async function deleteReportApi(token: string, id: string) {
  return callNeonFunction<{ ok: boolean; id: string; txid: string }>(`/api/reports/${id}`, token, {
    method: 'DELETE',
  });
}

export async function fetchNotificationsApi(token: string) {
  return callNeonFunction<{ notifications: PostgresNotificationRow[]; unreadCount: number }>(
    '/api/notifications',
    token,
    { method: 'GET' }
  );
}

export async function markNotificationReadApi(token: string, id: string) {
  return callNeonFunction<{ notification: PostgresNotificationRow; txid: string }>(
    `/api/notifications/${id}/read`,
    token,
    { method: 'PATCH', body: JSON.stringify({}) }
  );
}

export async function markAllNotificationsReadApi(token: string) {
  return callNeonFunction<{ ok: boolean; updated: number; txid: string }>(
    '/api/notifications/read-all',
    token,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

export async function deleteNotificationApi(token: string, id: string) {
  return callNeonFunction<{ ok: boolean; id: string; txid: string }>(
    `/api/notifications/${id}`,
    token,
    { method: 'DELETE' }
  );
}

export async function fetchSealedQueriesApi(token: string) {
  return callNeonFunction<SealedWorkspaceQueries>('/api/realtime/queries', token, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchAiModelsApi(token: string) {
  return callNeonFunction<{
    ok: boolean;
    gatewayStatus: number;
    error?: string;
    models: Array<{ id?: string; name?: string }>;
  }>('/api/ai/models', token, { method: 'GET' });
}

export async function requestAiExplanationApi(
  token: string,
  payload: {
    model?: string;
    reportTitle: string;
    classification: string;
    summary: string;
    factors: Array<{ label: string; impact: string; detail: string }>;
    contextNotes: string[];
  }
) {
  return callNeonFunction<{
    ok: boolean;
    source: string;
    gatewayStatus: number;
    model?: string;
    explanation?: string;
    error?: string;
  }>('/api/ai/explain', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

function mapFastApiToScenario(resp: BackendAnalysisResponse, label: string, note: string): ShowcaseScenario {
  const validValues = resp.time_series
    .map((p) => p.kwh)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const total = validValues.reduce((sum, v) => sum + v, 0);
  const avg = validValues.length > 0 ? total / validValues.length : 0;

  return {
    id: resp.classification === 'suspicious' ? 'drop' : 'normal',
    label,
    statusLabel:
      resp.classification === 'suspicious' ? 'Suspicious Pattern Detected' : 'Normal Consumption Pattern',
    statusTone: resp.classification === 'suspicious' ? 'caution' : 'normal',
    assessmentNote: note,
    completenessPct: `${resp.data_completeness_pct.toFixed(1)}%`,
    monthlyTotalKwh: `${total.toFixed(1)} kWh`,
    dailyAverageKwh: `${avg.toFixed(1)} kWh/day`,
    flaggedWindow:
      resp.suspicious_intervals[0]
        ? `${resp.suspicious_intervals[0].start_date} to ${resp.suspicious_intervals[0].end_date}`
        : 'None',
    summary: resp.summary,
    series: resp.time_series.slice(-90).map((pt) => ({
      date: pt.date,
      kwh: pt.kwh ?? 0,
      baseline: Number(avg.toFixed(2)),
      flagged: pt.is_flagged,
      context: undefined,
    })),
    factors: resp.top_factors.map((f) => ({
      label: f.label,
      detail: `${f.feature} (${f.direction.replace('_', ' ')})`,
      direction: f.direction === 'increases_suspicion' ? 'up' : 'down',
      relativeWeight: Math.min(100, Math.max(15, Math.round(Math.abs(f.impact) * 100))),
    })),
    alternatives: resp.alternative_explanations,
    verificationSteps: resp.verification_steps,
  };
}

function toContextIntervalInputs(intervals: ContextInterval[]): ContextIntervalInput[] {
  return intervals.map((i) => ({
    start_date: i.startDate,
    end_date: i.endDate,
    type: i.type === 'vacation' || i.type === 'temporary_absence' ? 'vacation' : 'outage',
  }));
}

export async function analyzeCsvViaFastApi(
  file: File,
  intervals: ContextInterval[]
): Promise<ShowcaseScenario | null> {
  if (isMockApiEnabled()) return null;
  try {
    const data = await analyzeCsvRaw(file, toContextIntervalInputs(intervals));
    return mapFastApiToScenario(
      data,
      `FastAPI Analysis (${file.name})`,
      `FastAPI Backend (${data.model_version})`
    );
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    return null;
  }
}

export async function analyzeAutoFetchViaFastApi(
  provider: string,
  meterId: string,
  intervals: ContextInterval[]
): Promise<ShowcaseScenario | null> {
  if (isMockApiEnabled()) return null;
  try {
    const safeProvider: UtilityProvider = VALID_PROVIDERS.has(provider)
      ? (provider as UtilityProvider)
      : 'DESCO';
    const data = await analyzeAutoFetchRaw({
      provider: safeProvider,
      meter_id: meterId,
      context_intervals: toContextIntervalInputs(intervals),
    });
    return mapFastApiToScenario(
      data,
      `Auto-Fetch (${provider} / ${meterId})`,
      `FastAPI Backend (${data.model_version})`
    );
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    return null;
  }
}

export interface BackendConnectivityStatus {
  fastApiOk: boolean;
  neonFunctionOk: boolean;
  postgresConnected: boolean;
  mode: string;
  modelVersion: string;
  latencyMs: number;
}

export async function fetchConnectivitySimultaneously(): Promise<BackendConnectivityStatus> {
  const started = performance.now();
  const [fastApiResult, neonFnResult] = await Promise.allSettled([
    fetchHealth(),
    NEON_FUNCTION_URL
      ? fetch(`${NEON_FUNCTION_URL}/health`).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
  ]);

  const fastApi =
    fastApiResult.status === 'fulfilled' ? fastApiResult.value : null;

  const neonFn =
    neonFnResult.status === 'fulfilled'
      ? (neonFnResult.value as { status?: string } | null)
      : null;

  return {
    fastApiOk: Boolean(fastApi?.status === 'ok'),
    neonFunctionOk: Boolean(neonFn?.status === 'ok'),
    postgresConnected: Boolean(fastApi?.postgres_connected),
    mode: fastApi?.mode ?? 'offline',
    modelVersion: fastApi?.model_version ?? 'offline-preview',
    latencyMs: Math.round(performance.now() - started),
  };
}

export interface MeterSimultaneousFeed {
  meterId: string;
  label: string;
  utility: string;
  scenario: ShowcaseScenario;
  latencyMs: number;
  source: 'live-fastapi' | 'offline-fallback';
}

export interface SimultaneousSyncBatch {
  feeds: MeterSimultaneousFeed[];
  totalLatencyMs: number;
  syncedAt: string;
}

const VALID_PROVIDERS = new Set(['DESCO', 'DPDC', 'BPDB', 'BREB', 'NESCO', 'WZPDCL']);

export async function fetchAllMetersSimultaneously(
  meters: HouseholdMeter[],
  intervals: ContextInterval[]
): Promise<SimultaneousSyncBatch> {
  const batchStarted = performance.now();

  const feeds = await Promise.all(
    meters.map(async (meter, idx): Promise<MeterSimultaneousFeed> => {
      const started = performance.now();
      const safeProvider = VALID_PROVIDERS.has(meter.utility) ? meter.utility : 'DESCO';
      let liveScenario: ShowcaseScenario | null = null;
      try {
        liveScenario = await analyzeAutoFetchViaFastApi(safeProvider, meter.id, intervals);
      } catch {
        liveScenario = null;
      }
      const latencyMs = Math.round(performance.now() - started);

      if (liveScenario) {
        return {
          meterId: meter.id,
          label: meter.label,
          utility: safeProvider,
          scenario: {
            ...liveScenario,
            label: `${meter.label} (${safeProvider})`,
          },
          latencyMs,
          source: 'live-fastapi',
        };
      }

      const fallbackKey = idx % 2 === 0 ? 'drop' : 'normal';
      return {
        meterId: meter.id,
        label: meter.label,
        utility: safeProvider,
        scenario: {
          ...SHOWCASE_SCENARIOS[fallbackKey],
          label: `${meter.label} (${safeProvider})`,
          assessmentNote: 'Offline Sample Telemetry (Start FastAPI for Live Sync)',
        },
        latencyMs,
        source: 'offline-fallback',
      };
    })
  );

  return {
    feeds,
    totalLatencyMs: Math.round(performance.now() - batchStarted),
    syncedAt: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}
