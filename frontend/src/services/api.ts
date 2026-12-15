import type {
  AnalysisResponse,
  AutoFetchAnalyzeRequest,
  BackendAnalysisResponse,
  BackendErrorResponse,
  ContextIntervalInput,
  DailyConsumptionPoint,
  HealthStatusResponse,
  SampleProfileMeta,
  UtilityProvider,
  XaiFactor,
} from '../types/analysis';
import { SAMPLE_RESPONSES, type SampleProfileKey } from '../mocks/sampleResponses';

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000/api/v1';

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).trim();
  return configured.replace(/\/+$/, '');
}

export function isMockApiEnabled(): boolean {
  return import.meta.env.VITE_USE_MOCK_API === 'true';
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    options: {
      status: number;
      code: string;
      details?: Record<string, unknown>;
      retryAfterSeconds?: number;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

function parseRetryAfter(response: Response, details?: Record<string, unknown>): number | undefined {
  const headerVal = response.headers.get('Retry-After');
  if (headerVal) {
    const parsed = Number.parseInt(headerVal, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const detailVal = details?.retry_after_seconds;
  if (typeof detailVal === 'number' && Number.isFinite(detailVal) && detailVal > 0) {
    return Math.ceil(detailVal);
  }
  return undefined;
}

async function parseApiError(response: Response): Promise<ApiError> {
  const rawBody = await response.json().catch(() => null);
  const errorObj = (rawBody as BackendErrorResponse | null)?.error;
  const code = errorObj?.code || `HTTP_${response.status}`;
  const details = errorObj?.details;
  const retryAfterSeconds = parseRetryAfter(response, details);

  if (response.status === 429) {
    const cooldownText = retryAfterSeconds
      ? ` Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} before trying again.`
      : ' Please wait a moment before trying again.';
    return new ApiError(
      `${errorObj?.message || 'Too many analysis requests.'}${cooldownText}`.trim(),
      { status: 429, code, details, retryAfterSeconds }
    );
  }

  if (errorObj?.message) {
    return new ApiError(errorObj.message, {
      status: response.status,
      code,
      details,
      retryAfterSeconds,
    });
  }

  if (response.status >= 500) {
    return new ApiError('The analysis service encountered a server error. Please try again later.', {
      status: response.status,
      code,
    });
  }

  return new ApiError(`Request failed with status ${response.status}.`, {
    status: response.status,
    code,
  });
}

function resolveContextType(
  isoDate: string,
  intervals: ContextIntervalInput[]
): 'vacation' | 'outage' | undefined {
  const match = intervals.find((item) => item.start_date <= isoDate && isoDate <= item.end_date);
  return match?.type;
}

function mapRiskBand(band: BackendAnalysisResponse['risk_band']): AnalysisResponse['riskBand'] {
  if (band === 'high') return 'Elevated';
  if (band === 'moderate') return 'Moderate';
  return 'Low';
}

export function mapBackendAnalysisToUi(
  raw: BackendAnalysisResponse,
  contextIntervals: ContextIntervalInput[] = []
): AnalysisResponse {
  const validValues = raw.time_series
    .map((pt) => pt.kwh)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const avgKwh =
    validValues.length > 0
      ? Number((validValues.reduce((sum, v) => sum + v, 0) / validValues.length).toFixed(2))
      : undefined;

  const series: DailyConsumptionPoint[] = raw.time_series.map((pt) => ({
    date: pt.date,
    kwh: pt.kwh ?? 0,
    baselineKwh: avgKwh,
    isSuspicious: pt.is_flagged,
    isMissing: pt.is_missing,
    contextType: resolveContextType(pt.date, contextIntervals),
  }));

  const topFactors: XaiFactor[] = raw.top_factors.map((factor) => ({
    id: factor.feature,
    title: factor.label,
    description: `${factor.feature} (${factor.direction.replace(/_/g, ' ')}, impact ${factor.impact.toFixed(3)})`,
    impactDirection:
      factor.direction === 'increases_suspicion' ? 'increases_risk' : 'decreases_risk',
  }));

  return {
    analysisId: raw.analysis_id,
    modelVersion: raw.model_version,
    anomalyScore: raw.anomaly_score,
    isCalibrated: raw.is_calibrated,
    status: raw.classification === 'suspicious' ? 'suspicious_pattern_detected' : 'normal',
    riskBand: mapRiskBand(raw.risk_band),
    completenessPercent: raw.data_completeness_pct,
    summaryMessage: raw.summary,
    suspiciousIntervals: raw.suspicious_intervals,
    series,
    topFactors,
    alternativeExplanations: raw.alternative_explanations,
    verificationSteps: raw.verification_steps,
  };
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, init);
  if (!response.ok) {
    throw await parseApiError(response);
  }
  return (await response.json()) as T;
}

export async function fetchHealth(): Promise<HealthStatusResponse> {
  if (isMockApiEnabled()) {
    return {
      status: 'ok',
      mode: 'mock',
      model_version: 'mock-frontend-v1',
      expected_window_days: 1034,
      postgres_connected: false,
      postgres_database: null,
      postgres_tables: 0,
      ai_gateway_configured: false,
    };
  }
  return requestJson<HealthStatusResponse>('/health', { method: 'GET' });
}

export async function fetchSamples(): Promise<SampleProfileMeta[]> {
  if (isMockApiEnabled()) {
    return [
      {
        id: 'suspicious_drop',
        label: 'Unusual Multi-Day Drop',
        description: 'Sharp drop below household baseline without marked absence dates.',
        classification: 'suspicious',
      },
      {
        id: 'normal_household',
        label: 'Normal Household Pattern',
        description: 'Steady daily consumption aligned with historical baseline.',
        classification: 'normal',
      },
      {
        id: 'vacation_context',
        label: 'Vacation Context Applied',
        description: 'Low consumption explained by user-provided absence dates.',
        classification: 'normal',
      },
    ];
  }
  return requestJson<SampleProfileMeta[]>('/samples', { method: 'GET' });
}

export async function analyzeCsvRaw(
  file: File,
  contextIntervals: ContextIntervalInput[] = []
): Promise<BackendAnalysisResponse> {
  const form = new FormData();
  form.append('file', file);
  if (contextIntervals.length > 0) {
    form.append('context_json', JSON.stringify(contextIntervals));
  }
  // Do NOT set Content-Type manually so the browser sets multipart/form-data boundary.
  return requestJson<BackendAnalysisResponse>('/analyze', {
    method: 'POST',
    body: form,
  });
}

export async function analyzeCsv(
  file: File,
  contextIntervals: ContextIntervalInput[] = []
): Promise<AnalysisResponse> {
  if (isMockApiEnabled()) {
    return Promise.resolve(SAMPLE_RESPONSES.suspicious_drop);
  }
  const raw = await analyzeCsvRaw(file, contextIntervals);
  return mapBackendAnalysisToUi(raw, contextIntervals);
}

export async function analyzeAutoFetchRaw(payload: {
  provider: UtilityProvider;
  meter_id: string;
  context_intervals?: ContextIntervalInput[];
}): Promise<BackendAnalysisResponse> {
  const body: AutoFetchAnalyzeRequest = {
    source: 'auto_fetch',
    provider: payload.provider,
    meter_id: payload.meter_id,
    context_intervals: payload.context_intervals ?? [],
  };
  return requestJson<BackendAnalysisResponse>('/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function analyzeAutoFetch(payload: {
  provider: UtilityProvider;
  meter_id: string;
  context_intervals?: ContextIntervalInput[];
}): Promise<AnalysisResponse> {
  if (isMockApiEnabled()) {
    return Promise.resolve(SAMPLE_RESPONSES.normal);
  }
  const intervals = payload.context_intervals ?? [];
  const raw = await analyzeAutoFetchRaw({ ...payload, context_intervals: intervals });
  return mapBackendAnalysisToUi(raw, intervals);
}

export async function analyzeSampleProfile(profile: SampleProfileKey): Promise<AnalysisResponse> {
  if (isMockApiEnabled()) {
    return Promise.resolve(SAMPLE_RESPONSES[profile]);
  }

  // Deterministic demo feeds matching backend mock_ai.py seed parity
  if (profile === 'suspicious_drop') {
    return analyzeAutoFetch({ provider: 'DESCO', meter_id: 'MTR-DEMO-DROP-02' });
  }
  if (profile === 'vacation_fp') {
    return analyzeAutoFetch({
      provider: 'DESCO',
      meter_id: 'MTR-DEMO-DROP-02',
      context_intervals: [
        { start_date: '2026-11-13', end_date: '2026-11-19', type: 'vacation' },
      ],
    });
  }
  return analyzeAutoFetch({ provider: 'DESCO', meter_id: 'MTR-DHK-4092' });
}
