import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  ApiError,
  analyzeAutoFetch,
  analyzeCsv,
  fetchHealth,
  fetchSamples,
  mapBackendAnalysisToUi,
} from '../services/api';
import type { BackendAnalysisResponse } from '../types/analysis';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const SAMPLE_BACKEND_RESPONSE: BackendAnalysisResponse = {
  analysis_id: 'a7f3c910-4b2e-4d8a-9f11-123456789abc',
  model_version: 'xgb-windowed-v1',
  classification: 'suspicious',
  anomaly_score: 0.78,
  risk_band: 'high',
  is_calibrated: false,
  data_completeness_pct: 96.4,
  summary: 'An unusual drop in recorded electricity consumption was detected.',
  suspicious_intervals: [
    {
      start_date: '2026-11-02',
      end_date: '2026-11-03',
      reason: 'Sharp drop below baseline.',
      shap_impact: 0.41,
    },
  ],
  top_factors: [
    {
      feature: 'pct_drop',
      label: 'Percentage drop relative to household historical mean',
      direction: 'increases_suspicion',
      impact: 0.41,
    },
  ],
  alternative_explanations: ['Temporary household absence'],
  verification_steps: ['Compare your meter LCD reading against your latest bill.'],
  time_series: [
    { date: '2026-11-01', kwh: 11.2, is_missing: false, is_flagged: false },
    { date: '2026-11-02', kwh: 1.8, is_missing: false, is_flagged: true },
    { date: '2026-11-03', kwh: null, is_missing: true, is_flagged: true },
  ],
};

describe('Frontend API client (services/api.ts)', () => {
  it('maps FastAPI snake_case AnalysisResponse to camelCase UI model', () => {
    const mapped = mapBackendAnalysisToUi(SAMPLE_BACKEND_RESPONSE, [
      { start_date: '2026-11-03', end_date: '2026-11-03', type: 'outage' },
    ]);

    expect(mapped.status).toBe('suspicious_pattern_detected');
    expect(mapped.riskBand).toBe('Elevated');
    expect(mapped.completenessPercent).toBe(96.4);
    expect(mapped.summaryMessage).toBe(SAMPLE_BACKEND_RESPONSE.summary);
    expect(mapped.series).toHaveLength(3);
    expect(mapped.series[1].isSuspicious).toBe(true);
    expect(mapped.series[2].isMissing).toBe(true);
    expect(mapped.series[2].contextType).toBe('outage');
    expect(mapped.topFactors[0]).toMatchObject({
      id: 'pct_drop',
      title: 'Percentage drop relative to household historical mean',
      impactDirection: 'increases_risk',
    });
  });

  it('calls /health, /samples, and /analyze (FormData without Content-Type + JSON auto_fetch)', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000/api/v1');

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            mode: 'mock',
            model_version: 'xgb-windowed-v1',
            expected_window_days: 1034,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/samples')) {
        return new Response(
          JSON.stringify([
            {
              id: 'suspicious_drop',
              label: 'Unusual Drop',
              description: 'Demo',
              classification: 'suspicious',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/analyze')) {
        return new Response(JSON.stringify(SAMPLE_BACKEND_RESPONSE), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(null, { status: 404, statusText: init?.method || 'GET' });
    });
    vi.stubGlobal('fetch', fetchMock);

    const health = await fetchHealth();
    expect(health.status).toBe('ok');

    const samples = await fetchSamples();
    expect(samples[0].id).toBe('suspicious_drop');

    const file = new File(['date,kwh\n2026-11-01,11.2\n'], 'usage.csv', { type: 'text/csv' });
    const csvRes = await analyzeCsv(file, [
      { start_date: '2026-11-01', end_date: '2026-11-01', type: 'vacation' },
    ]);
    expect(csvRes.status).toBe('suspicious_pattern_detected');

    const csvCallInit = fetchMock.mock.calls[2][1];
    expect(csvCallInit?.body).toBeInstanceOf(FormData);
    expect(csvCallInit?.headers).toBeUndefined();

    const autoRes = await analyzeAutoFetch({
      provider: 'DESCO',
      meter_id: 'MTR-DHK-4092',
      context_intervals: [],
    });
    expect(autoRes.riskBand).toBe('Elevated');
    const autoCallInit = fetchMock.mock.calls[3][1];
    expect(autoCallInit?.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it('parses FastAPI 422 ErrorResponse and 429 Retry-After cooldown into ApiError', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000/api/v1');

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: {
                code: 'INVALID_CSV_SCHEMA',
                message: "CSV must contain 'date' and 'kwh' columns.",
                details: { missing_columns: ['kwh'] },
              },
            }),
            { status: 422, headers: { 'Content-Type': 'application/json' } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: {
                code: 'RATE_LIMIT_EXCEEDED',
                message: 'Too many analysis requests.',
                details: { retry_after_seconds: 45 },
              },
            }),
            {
              status: 429,
              headers: { 'Content-Type': 'application/json', 'Retry-After': '45' },
            }
          )
        )
    );

    const file = new File(['bad\n'], 'bad.csv', { type: 'text/csv' });
    await expect(analyzeCsv(file)).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'INVALID_CSV_SCHEMA',
      message: "CSV must contain 'date' and 'kwh' columns.",
    });

    await expect(
      analyzeAutoFetch({ provider: 'DESCO', meter_id: 'MTR-1', context_intervals: [] })
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfterSeconds: 45,
    } satisfies Partial<ApiError>);
  });

  it('uses offline mock responses when VITE_USE_MOCK_API=true', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const health = await fetchHealth();
    expect(health.mode).toBe('mock');
    const csvRes = await analyzeCsv(new File(['date,kwh\n'], 'test.csv', { type: 'text/csv' }));
    expect(csvRes.status).toBe('suspicious_pattern_detected');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
