import type {
  AnalysisResponse,
  AutoFetchAnalyzeRequest,
  BackendAnalysisResponse,
  BackendErrorResponse,
  BillAnalysisResponse,
  BillAnalyzeRequest,
  BillSampleProfile,
  ContextIntervalInput,
  DailyConsumptionPoint,
  HealthStatusResponse,
  PeerBandInfo,
  PeerBenchmarksResponse,
  PeerCompareResponse,
  PeerFeatureMetric,
  SampleProfileMeta,
  UtilityProvider,
  XaiFactor,
} from '../types/analysis';
import { SAMPLE_RESPONSES, type SampleProfileKey } from '../mocks/sampleResponses';
import { FASTAPI_URL } from '../lib/neonConfig';

const DEFAULT_API_BASE_URL = `${FASTAPI_URL}/api/v1`;

function isLocalhostHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).trim();
  // Guard against stale localhost env vars accidentally baked into a deployed production build
  if (
    typeof window !== 'undefined' &&
    !isLocalhostHost(window.location.hostname) &&
    /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(configured)
  ) {
    return `${DEFAULT_API_BASE_URL}`.replace(/\/+$/, '');
  }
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

  if (response.status === 503 || code === 'SERVICE_UNAVAILABLE') {
    const detailMsg = errorObj?.message ? `${errorObj.message} ` : '';
    return new ApiError(
      `${detailMsg}Ensure the local XGBoost model artifacts are installed in models/bill_anomaly/.`.trim(),
      { status: 503, code, details, retryAfterSeconds }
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

const MOCK_BILL_SAMPLES: BillSampleProfile[] = [
  {
    key: 'normal',
    label: 'Normal Household (12 Months)',
    description: 'Steady 12-month billing pattern around ~200 kWh/month.',
    months: [200, 205, 198, 210, 202, 199, 207, 204, 201, 206, 203, 200],
  },
  {
    key: 'suspicious',
    label: 'Late-Year Sharp Drop (12 Months)',
    description: 'Pronounced drop in the last 4 months compared to earlier billing history.',
    months: [210, 198, 205, 190, 220, 230, 215, 200, 90, 80, 75, 70],
  },
  {
    key: 'faulty',
    label: 'Repeated Zero-Bill Months (12 Months)',
    description: 'Multiple intermittent zero-kWh billing months indicating potential meter fault or vacancy.',
    months: [200, 210, 0, 0, 0, 205, 198, 0, 0, 202, 200, 0],
  },
];

function buildMockBillAnalysis(payload: BillAnalyzeRequest): BillAnalysisResponse {
  const values = payload.months;
  const labels =
    payload.month_labels && payload.month_labels.length === 12
      ? payload.month_labels
      : Array.from({ length: 12 }, (_, idx) => `M${idx + 1}`);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const prev9 = values.slice(0, 9).reduce((sum, v) => sum + v, 0) / 9;
  const last3 = values.slice(9).reduce((sum, v) => sum + v, 0) / 3;
  const nearZeros = values.filter((v) => v < 0.1 * mean).length;
  const isDrop = prev9 > 0 && last3 < 0.5 * prev9;
  const isSuspicious = isDrop || nearZeros >= 2;

  return {
    mode: 'xgboost_shap',
    classification: isSuspicious ? 'suspicious' : 'normal',
    risk_band: isSuspicious ? 'moderate' : 'low',
    is_calibrated: false,
    summary: isSuspicious
      ? 'Offline mock preview: Your 12-month billing pattern shows a moderate shift worth reviewing.'
      : 'Offline mock preview: No unusual 12-month billing pattern was detected.',
    top_factors: isSuspicious
      ? [
          {
            feature: isDrop ? 'min_ratio' : 'mom_min',
            label: isDrop
              ? 'Lowest month is significantly below your yearly average'
              : 'Largest single-month change: -100%',
            direction: 'increases_suspicion',
            impact: 0.21,
          },
        ]
      : [],
    rule_notes: [
      ...(isDrop
        ? [
            {
              code: 'RECENT_3M_DROP',
              text: `Last 3 months are ${Math.round((1 - last3 / prev9) * 100)}% lower than the 9 before`,
              source: 'rule' as const,
            },
          ]
        : []),
      ...(nearZeros >= 2
        ? [
            {
              code: 'NEAR_ZERO_MONTHS',
              text: `${nearZeros} months with near-zero usage (empty home, travel or meter fault?)`,
              source: 'rule' as const,
            },
          ]
        : []),
    ],
    chart: {
      months: labels,
      values,
      peer_reference: values.map(() => Number(mean.toFixed(1))),
    },
    alternative_explanations: isSuspicious
      ? [
          'Seasonal air-conditioning or electric heater changes across summer and winter months',
          'Extended household travel or temporarily vacant home',
        ]
      : ['Normal seasonal variation across household appliance cycles'],
    verification_steps: isSuspicious
      ? [
          'Compare your physical meter LCD reading against your last 3 utility bills without breaking any seal.',
          'Contact your utility provider if billed units differ from the meter.',
        ]
      : ['No urgent billing anomaly requires investigation for this 12-month period.'],
    disclaimer:
      'Screening aid only, never legal or forensic proof of electricity theft. Peer comparison bands originate from SGCC data and are unvalidated on local utility tariffs.',
  };
}

export async function fetchBillSamples(): Promise<BillSampleProfile[]> {
  if (isMockApiEnabled()) {
    return Promise.resolve(MOCK_BILL_SAMPLES);
  }
  return requestJson<BillSampleProfile[]>('/bill-samples', { method: 'GET' });
}

export async function analyzeBills(
  payload: BillAnalyzeRequest
): Promise<BillAnalysisResponse> {
  if (isMockApiEnabled()) {
    return Promise.resolve(buildMockBillAnalysis(payload));
  }
  return requestJson<BillAnalysisResponse>('/analyze-bills', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

const FALLBACK_PEER_EDGES = [23.3, 60.3, 100.4, 140.6, 183.0, 228.3, 283.0, 360.1, 505.4];
const FALLBACK_PEER_MEANS = [0.0, 5.6, 37.5, 77.2, 116.8, 157.5, 199.6, 248.6, 311.5, 409.8, 710.6];
const FALLBACK_SEASONAL_SHAPE = [
  1.04, 1.05, 0.99, 0.93, 0.93, 0.98, 1.05, 1.1, 1.03, 0.95, 0.94, 1.01,
];

function buildFallbackPeerBands(): PeerBandInfo[] {
  return FALLBACK_PEER_MEANS.map((mean, idx) => {
    let minKwh = 0;
    let maxKwh: number | null = 0.5;
    let label = 'Band 0 — Near-Zero / Vacant (≤ 0.5 kWh/mo)';
    if (idx === 1) {
      minKwh = 0.5;
      maxKwh = FALLBACK_PEER_EDGES[0];
      label = `Band 1 — 0.5–${maxKwh.toFixed(1)} kWh/mo`;
    } else if (idx >= 2 && idx <= FALLBACK_PEER_EDGES.length) {
      minKwh = FALLBACK_PEER_EDGES[idx - 2];
      maxKwh = FALLBACK_PEER_EDGES[idx - 1];
      label = `Band ${idx} — ${minKwh.toFixed(1)}–${maxKwh.toFixed(1)} kWh/mo`;
    } else if (idx > FALLBACK_PEER_EDGES.length) {
      minKwh = FALLBACK_PEER_EDGES[FALLBACK_PEER_EDGES.length - 1];
      maxKwh = null;
      label = `Band ${idx} — ≥ ${minKwh.toFixed(1)} kWh/mo`;
    }
    return {
      band_index: idx,
      label,
      min_kwh: minKwh,
      max_kwh: maxKwh,
      mean_kwh: mean,
      monthly_profile: FALLBACK_SEASONAL_SHAPE.map((s) => Number((mean * s).toFixed(1))),
    };
  });
}

function buildMockPeerCompare(payload: BillAnalyzeRequest): PeerCompareResponse {
  const bands = buildFallbackPeerBands();
  const w = payload.months;
  const mean = w.reduce((sum, v) => sum + v, 0) / w.length;
  let bandIdx = 0;
  if (mean > 0.5) {
    bandIdx = 1 + FALLBACK_PEER_EDGES.filter((edge) => mean >= edge).length;
  }
  const matched = bands[Math.min(bandIdx, bands.length - 1)];
  const pr = matched.monthly_profile;
  const eps = 1e-6;
  const pm = pr.reduce((s, v) => s + v, 0) / pr.length;
  const l3 = w.slice(9).reduce((s, v) => s + v, 0) / 3;
  const p3 = pr.slice(9).reduce((s, v) => s + v, 0) / 3;
  const prev9 = w.slice(0, 9).reduce((s, v) => s + v, 0) / 9;
  const pPrev9 = pr.slice(0, 9).reduce((s, v) => s + v, 0) / 9;
  const vsLevel = mean / (pm + eps);
  const vsLast3 = l3 / (p3 + eps);
  const dropDiff = l3 / (prev9 + eps) - p3 / (pPrev9 + eps);
  const stdW = Math.sqrt(w.reduce((s, v) => s + (v - mean) ** 2, 0) / w.length);
  const stdP = Math.sqrt(pr.reduce((s, v) => s + (v - pm) ** 2, 0) / pr.length);
  const corr =
    stdW > 0 && stdP > 0
      ? w.reduce((s, v, i) => s + (v - mean) * (pr[i] - pm), 0) / (w.length * stdW * stdP)
      : 0;
  const gap = w.reduce((s, v, i) => s + Math.abs(v - pr[i]), 0) / w.length / (pm + eps);

  const peerMetrics: PeerFeatureMetric[] = [
    {
      feature: 'vs_peer_level',
      title: 'Annual Usage vs. Peer Tier',
      value: Number(vsLevel.toFixed(4)),
      formatted_value: `${Math.round(vsLevel * 100)}%`,
      interpretation: `Your usage is ${Math.round(vsLevel * 100)}% of similar homes' average`,
      status: Math.abs(1 - vsLevel) <= 0.2 ? 'aligned' : Math.abs(1 - vsLevel) <= 0.4 ? 'watch' : 'divergent',
    },
    {
      feature: 'vs_peer_last3',
      title: 'Last 3 Months vs. Peer Tier',
      value: Number(vsLast3.toFixed(4)),
      formatted_value: `${Math.round(vsLast3 * 100)}%`,
      interpretation: `Your last 3 months are ${Math.round(vsLast3 * 100)}% of similar homes' last 3`,
      status: Math.abs(1 - vsLast3) <= 0.25 ? 'aligned' : Math.abs(1 - vsLast3) <= 0.45 ? 'watch' : 'divergent',
    },
    {
      feature: 'drop_minus_peer_drop',
      title: 'Recent Shift vs. Peer Shift',
      value: Number(dropDiff.toFixed(4)),
      formatted_value: `${dropDiff >= 0 ? '+' : ''}${Math.round(dropDiff * 100)} pp`,
      interpretation:
        dropDiff < -0.1
          ? `Recent 3-month trend dropped ${Math.round(Math.abs(dropDiff) * 100)} percentage points more sharply than peers`
          : dropDiff > 0.1
          ? `Recent 3-month trend rose ${Math.round(Math.abs(dropDiff) * 100)} percentage points above peers`
          : 'Recent 3-month trajectory closely tracks similar-usage households',
      status: Math.abs(dropDiff) <= 0.2 ? 'aligned' : Math.abs(dropDiff) <= 0.4 ? 'watch' : 'divergent',
    },
    {
      feature: 'peer_corr',
      title: 'Seasonal Shape Correlation',
      value: Number(corr.toFixed(4)),
      formatted_value: `${corr >= 0 ? '+' : ''}${corr.toFixed(2)}`,
      interpretation: `Your monthly pattern differs from similar homes (match ${corr.toFixed(2)})`,
      status: corr >= 0.45 ? 'aligned' : corr >= 0.15 ? 'watch' : 'divergent',
    },
    {
      feature: 'peer_gap',
      title: 'Average Monthly Peer Gap',
      value: Number(gap.toFixed(4)),
      formatted_value: `${Math.round(gap * 100)}%`,
      interpretation: `Your months differ from similar homes by ${Math.round(gap * 100)}% on average`,
      status: gap <= 0.2 ? 'aligned' : gap <= 0.4 ? 'watch' : 'divergent',
    },
  ];

  const labels =
    payload.month_labels && payload.month_labels.length === 12
      ? payload.month_labels
      : Array.from({ length: 12 }, (_, idx) => `M${idx + 1}`);

  return {
    model_version: 'damini-bill-xgb-v1',
    matched_band: matched,
    household_mean_kwh: Number(mean.toFixed(1)),
    household_total_kwh: Number(w.reduce((s, v) => s + v, 0).toFixed(1)),
    peer_total_kwh: Number(pr.reduce((s, v) => s + v, 0).toFixed(1)),
    chart: {
      months: labels,
      values: w,
      peer_reference: pr,
    },
    peer_metrics: peerMetrics,
    summary: `Offline preview: Matched ${matched.label} using SGCC usage-tier boundaries.`,
    disclaimer:
      'Screening aid only, never legal or forensic proof of electricity theft. Peer comparison bands originate from SGCC data and are unvalidated on local utility tariffs.',
  };
}

export async function fetchPeerBenchmarks(): Promise<PeerBenchmarksResponse> {
  if (isMockApiEnabled()) {
    const bands = buildFallbackPeerBands();
    return Promise.resolve({
      model_version: 'damini-bill-xgb-v1',
      source_dataset: 'SGCC Smart-Meter Usage-Level Bands (peer_ref.joblib)',
      band_count: bands.length,
      edges: FALLBACK_PEER_EDGES,
      bands,
      disclaimer:
        'Screening aid only, never legal or forensic proof of electricity theft. Peer comparison bands originate from SGCC data and are unvalidated on local utility tariffs.',
    });
  }
  return requestJson<PeerBenchmarksResponse>('/peer-benchmarks', { method: 'GET' });
}

export async function comparePeerBenchmarks(
  payload: BillAnalyzeRequest
): Promise<PeerCompareResponse> {
  if (isMockApiEnabled()) {
    return Promise.resolve(buildMockPeerCompare(payload));
  }
  return requestJson<PeerCompareResponse>('/peer-benchmarks/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
