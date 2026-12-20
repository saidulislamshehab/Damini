import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { WorkspaceProvider } from '../context/WorkspaceContext';
import { AnalyzePage } from '../pages/AnalyzePage';
import { ApiError, analyzeBills, fetchBillSamples } from '../services/api';
import type { BillAnalysisResponse, BillSampleProfile } from '../types/analysis';
import { downloadBillsCsv, parseBillsCsv, serializeBillsCsv } from '../utils/billCsv';

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const SAMPLE_PROFILES: BillSampleProfile[] = [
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
    description: 'Multiple intermittent zero-kWh billing months.',
    months: [200, 210, 0, 0, 0, 205, 198, 0, 0, 202, 200, 0],
  },
];

const SAMPLE_BILL_RESULT: BillAnalysisResponse = {
  mode: 'xgboost_shap',
  classification: 'suspicious',
  risk_band: 'moderate',
  is_calibrated: false,
  summary: 'Your 12-month billing pattern shows a moderate shift worth reviewing.',
  top_factors: [
    {
      feature: 'min_ratio',
      label: 'Lowest month is only 42% of your average',
      direction: 'increases_suspicion',
      impact: 0.2071,
    },
  ],
  rule_notes: [
    {
      code: 'RECENT_3M_DROP',
      text: 'Last 3 months are 62% lower than the 9 before',
      source: 'rule',
    },
  ],
  chart: {
    months: ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12'],
    values: [210, 198, 205, 190, 220, 230, 215, 200, 90, 80, 75, 70],
    peer_reference: [162, 164, 157, 148, 147, 156, 163, 172, 162, 151, 149, 159],
  },
  alternative_explanations: ['Seasonal air-conditioning or electric heater changes'],
  verification_steps: ['Compare your meter LCD reading against your last 3 utility bills.'],
  disclaimer:
    'Screening aid only, never legal or forensic proof of electricity theft. Peer comparison bands are derived from the SGCC smart-meter dataset and are unvalidated on Bangladeshi utility tariffs.',
};

describe('12-Month Bill Analyzer API & UI', () => {
  it('calls GET /bill-samples and POST /analyze-bills with JSON payload', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000/api/v1');

    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/bill-samples')) {
        return new Response(JSON.stringify(SAMPLE_PROFILES), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/analyze-bills')) {
        return new Response(JSON.stringify(SAMPLE_BILL_RESULT), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const samples = await fetchBillSamples();
    expect(samples).toHaveLength(3);
    expect(samples[1].key).toBe('suspicious');

    const payload = {
      months: SAMPLE_PROFILES[1].months,
      month_labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    };
    const result = await analyzeBills(payload);
    expect(result.mode).toBe('xgboost_shap');
    expect(result.risk_band).toBe('moderate');
    expect(result.top_factors[0].feature).toBe('min_ratio');

    const postInit = fetchMock.mock.calls[1][1];
    expect(postInit?.method).toBe('POST');
    expect(postInit?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(String(postInit?.body))).toEqual(payload);
  });

  it('parses 422, 429 Retry-After, and 503 SERVICE_UNAVAILABLE without falling back to mocks', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000/api/v1');

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: { code: 'VALIDATION_ERROR', message: 'Request validation failed.' },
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
                details: { retry_after_seconds: 30 },
              },
            }),
            { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '30' } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: {
                code: 'SERVICE_UNAVAILABLE',
                message: 'Missing 12-month bill model artifact(s): bill_model.json.',
              },
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          )
        )
    );

    await expect(analyzeBills({ months: SAMPLE_PROFILES[0].months })).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'VALIDATION_ERROR',
    });

    await expect(analyzeBills({ months: SAMPLE_PROFILES[0].months })).rejects.toMatchObject({
      name: 'ApiError',
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfterSeconds: 30,
    });

    try {
      await analyzeBills({ months: SAMPLE_PROFILES[0].months });
      throw new Error('Expected 503 ApiError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(503);
      expect(apiErr.code).toBe('SERVICE_UNAVAILABLE');
      expect(apiErr.message).toContain('models/bill_anomaly/');
    }
  });

  it('uses offline mock fallback for bill endpoints when VITE_USE_MOCK_API=true', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const samples = await fetchBillSamples();
    expect(samples).toHaveLength(3);
    const res = await analyzeBills({ months: samples[1].months });
    expect(res.mode).toBe('xgboost_shap');
    expect(res.is_calibrated).toBe(false);
    expect(res.classification).toBe('suspicious');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('renders 12 Monthly Bills mode, loads sample profile, validates input, and displays SHAP results', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000/api/v1');

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/bill-samples')) {
          return new Response(JSON.stringify(SAMPLE_PROFILES), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify(SAMPLE_BILL_RESULT), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      })
    );

    render(
      <ThemeProvider>
        <WorkspaceProvider>
          <MemoryRouter>
            <AnalyzePage />
          </MemoryRouter>
        </WorkspaceProvider>
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /12 monthly bills \(live ai\)/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /late-year sharp drop \(12 months\)/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /late-year sharp drop \(12 months\)/i }));
    const m1Input = screen.getByLabelText(/month 1 kwh/i) as HTMLInputElement;
    expect(m1Input.value).toBe('210');

    // Client-side guard blocks negative values
    fireEvent.change(m1Input, { target: { value: '-10' } });
    fireEvent.click(screen.getByRole('button', { name: /analyze 12 monthly bills \(live ai\)/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/month 1 must be a finite non-negative/i);

    // Restore valid sample and submit live request
    fireEvent.click(screen.getByRole('button', { name: /late-year sharp drop \(12 months\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /analyze 12 monthly bills \(live ai\)/i }));

    await waitFor(() => {
      expect(screen.getByText(/live xgboost \+ shap \(xgboost_shap\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/risk band: moderate/i)).toBeInTheDocument();
    expect(screen.getByText(/lowest month is only 42% of your average/i)).toBeInTheDocument();
    expect(screen.getByText(/RECENT_3M_DROP/)).toBeInTheDocument();
    expect(screen.getByText(/unvalidated on bangladeshi utility tariffs/i)).toBeInTheDocument();
  });

  it('serializes and parses 12-month CSVs across 2-column, 1-column, CRLF, and formula labels', () => {
    const janDec = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const months = [210, 198, 205, 190, 220, 230, 215, 200, 90, 80, 75, 70];

    const csv = serializeBillsCsv(months, janDec);
    expect(csv.startsWith('month,kwh\nJan,210\n')).toBe(true);

    const parsed = parseBillsCsv(csv);
    expect(parsed.months).toEqual(months);
    expect(parsed.labels).toEqual(janDec);
    expect(parsed.hasCustomLabels).toBe(true);

    // 1-column kwh list with BOM, CRLF, and blank lines
    const oneColCsv = `\uFEFFkwh\r\n${months.join('\r\n\r\n')}\r\n`;
    const parsedOneCol = parseBillsCsv(oneColCsv);
    expect(parsedOneCol.months).toEqual(months);
    expect(parsedOneCol.labels).toEqual(Array.from({ length: 12 }, (_, i) => `M${i + 1}`));
    expect(parsedOneCol.hasCustomLabels).toBe(false);

    // Neutralizes formula-like label prefixes and quotes commas
    const dangerousLabels = ['=SUM(A1)', '+1', '-test', '@cmd', 'May, 2026', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const sanitizedCsv = serializeBillsCsv(months, dangerousLabels);
    expect(sanitizedCsv).toContain("'=SUM(A1),210");
    expect(sanitizedCsv).toContain("'+1,198");
    expect(sanitizedCsv).toContain("'-test,205");
    expect(sanitizedCsv).toContain("'@cmd,190");
    expect(sanitizedCsv).toContain('"May, 2026",220');
  });

  it('rejects invalid 12-month CSVs (wrong row count, negative kWh, non-numeric)', () => {
    const elevenRows = ['month,kwh', ...Array.from({ length: 11 }, (_, i) => `M${i + 1},100`)].join('\n');
    expect(() => parseBillsCsv(elevenRows)).toThrow(/exactly 12/i);

    const thirteenRows = ['month,kwh', ...Array.from({ length: 13 }, (_, i) => `M${i + 1},100`)].join('\n');
    expect(() => parseBillsCsv(thirteenRows)).toThrow(/exactly 12/i);

    const negativeRow = ['month,kwh', ...Array.from({ length: 11 }, (_, i) => `M${i + 1},100`), 'M12,-5'].join('\n');
    expect(() => parseBillsCsv(negativeRow)).toThrow(/negative/i);

    const nonNumericRow = ['month,kwh', ...Array.from({ length: 11 }, (_, i) => `M${i + 1},100`), 'M12,abc'].join('\n');
    expect(() => parseBillsCsv(nonNumericRow)).toThrow(/not a valid finite number/i);
  });

  it('uploads valid 12-month CSV in UI, submits parsed payload, and rejects bad CSV without wiping state', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000/api/v1');

    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/bill-samples')) {
        return new Response(JSON.stringify(SAMPLE_PROFILES), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(SAMPLE_BILL_RESULT), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <ThemeProvider>
        <WorkspaceProvider>
          <MemoryRouter>
            <AnalyzePage />
          </MemoryRouter>
        </WorkspaceProvider>
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /12 monthly bills \(live ai\)/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/upload 12-month csv file/i)).toBeInTheDocument();
    });

    const fileInput = screen.getByLabelText(/upload 12-month csv file/i) as HTMLInputElement;

    const janDec = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const customMonths = [310, 295, 280, 275, 260, 250, 240, 230, 110, 95, 85, 80];
    const validCsv = serializeBillsCsv(customMonths, janDec);
    const validFile = new File([validCsv], 'household-bills.csv', { type: 'text/csv' });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /loaded 12 monthly readings from household-bills\.csv/i
      );
    });
    expect((screen.getByLabelText(/month 1 kwh/i) as HTMLInputElement).value).toBe('310');
    expect((screen.getByLabelText(/month 12 kwh/i) as HTMLInputElement).value).toBe('80');
    expect((screen.getByLabelText(/month 1 label/i) as HTMLInputElement).value).toBe('Jan');

    // Upload an invalid CSV and confirm form state is preserved while alert shows
    const badFile = new File(['month,kwh\nJan,100\nFeb,200\n'], 'short.csv', { type: 'text/csv' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/exactly 12 monthly data rows/i);
    });
    expect((screen.getByLabelText(/month 1 kwh/i) as HTMLInputElement).value).toBe('310');

    // Submit the valid parsed 12-number array + labels to POST /api/v1/analyze-bills
    fireEvent.click(screen.getByRole('button', { name: /analyze 12 monthly bills \(live ai\)/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    const analyzeInit = fetchMock.mock.calls[1][1];
    expect(JSON.parse(String(analyzeInit?.body))).toEqual({
      months: customMonths,
      month_labels: janDec,
    });

    // Verify Download CSV helper creates and revokes blob URL cleanly
    const createUrlSpy = vi.fn(() => 'blob:mock-csv');
    const revokeUrlSpy = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: createUrlSpy, revokeObjectURL: revokeUrlSpy });
    downloadBillsCsv(customMonths, janDec);
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-csv');
  });
});
