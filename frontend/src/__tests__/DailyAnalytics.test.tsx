import { describe, it, expect, beforeAll, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { buildDailyCsvContent, computeDailyMetrics, estimateDomesticSlabBdt } from '../lib/dailyAnalytics';
import { DailyConsumptionCharts } from '../components/workspace/DailyConsumptionCharts';
import { ThemeProvider } from '../context/ThemeContext';
import App from '../App';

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

describe('Daily Consumption Analytics & Simultaneous Sync Features', () => {
  it('computes daily rolling averages, cumulative totals, weekday means, and slab estimates', () => {
    const series = [
      { date: '2026-11-01', kwh: 10, baseline: 10 },
      { date: '2026-11-02', kwh: 12, baseline: 10 },
      { date: '2026-11-03', kwh: 2, baseline: 10, flagged: true },
      { date: '2026-11-04', kwh: 8, baseline: 10 },
    ];
    const intervals = [
      {
        id: 'c1',
        type: 'vacation' as const,
        startDate: '2026-11-04',
        endDate: '2026-11-04',
        note: 'Trip',
      },
    ];

    const summary = computeDailyMetrics(series, intervals);
    expect(summary.totalKwh).toBe(32);
    expect(summary.avgDailyKwh).toBe(8);
    expect(summary.peakDay?.date).toBe('2026-11-02');
    expect(summary.lowestDay?.date).toBe('2026-11-03');
    expect(summary.flaggedCount).toBe(1);
    expect(summary.rows[3].status).toBe('vacation');
    expect(summary.rows[3].cumulativeKwh).toBe(32);
    expect(estimateDomesticSlabBdt(100)).toBe(Math.round(75 * 5.26 + 25 * 7.2));

    const csv = buildDailyCsvContent(summary.rows);
    expect(csv).toContain('date,day_of_week,kwh,baseline_kwh,rolling_7d_kwh,cumulative_kwh,delta_pct,status');
    expect(csv).toContain('2026-11-03');
  });

  it('switches tabs in DailyConsumptionCharts and logs flagged window to context calendar', () => {
    const onLog = vi.fn();
    render(
      <ThemeProvider>
        <DailyConsumptionCharts
          title="Test Daily Series"
          series={[
            { date: '2026-11-01', kwh: 11, baseline: 11 },
            { date: '2026-11-02', kwh: 1.5, baseline: 11, flagged: true },
            { date: '2026-11-03', kwh: 1.8, baseline: 11, flagged: true },
          ]}
          onLogContextWindow={onLog}
        />
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /mark 2026-11-02\.\.2026-11-03 as vacation/i }));
    expect(onLog).toHaveBeenCalledWith('2026-11-02', '2026-11-03', 'vacation');

    fireEvent.click(screen.getByRole('button', { name: /day-by-day table/i }));
    expect(screen.getByText('2026-11-02')).toBeInTheDocument();
  });

  it('renders every-day graphs on Overview, triggers simultaneous sync, and supports report comparison', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /sign in to dashboard/i }));

    expect(
      screen.getByRole('heading', { name: /every-day consumption breakdown/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sync all meters now/i }));
    await waitFor(() => {
      expect(screen.getByText(/simultaneous multi-meter overlay/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /view all reports/i }));
    const compareButtons = screen.getAllByRole('button', { name: /compare/i });
    expect(compareButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(compareButtons[0]);
    fireEvent.click(compareButtons[1]);

    expect(screen.getByText(/side-by-side consumption comparison/i)).toBeInTheDocument();

    // Dashboard theme toggle works across workspace routes
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: /switch to light mode/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    fireEvent.click(screen.getByRole('button', { name: /switch to dark mode/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('defaults public pages to dark mode and toggles cleanly from Navbar', () => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    const [desktopToggle] = screen.getAllByRole('button', { name: /switch to light mode/i });
    fireEvent.click(desktopToggle);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem('damini-theme')).toBe('light');

    const [backToDark] = screen.getAllByRole('button', { name: /switch to dark mode/i });
    fireEvent.click(backToDark);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('damini-theme')).toBe('dark');
  });
});
