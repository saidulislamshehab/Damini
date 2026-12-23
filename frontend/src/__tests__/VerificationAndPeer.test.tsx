import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { WorkspaceProvider } from '../context/WorkspaceContext';
import { DashboardVerificationPage } from '../pages/DashboardVerificationPage';
import { PeerInsightsPage } from '../pages/PeerInsightsPage';
import * as api from '../services/api';

function renderRoute(initialEntry: string) {
  return render(
    <ThemeProvider>
      <WorkspaceProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/dashboard/verification" element={<DashboardVerificationPage />} />
            <Route path="/dashboard/peer-insights" element={<PeerInsightsPage />} />
          </Routes>
        </MemoryRouter>
      </WorkspaceProvider>
    </ThemeProvider>
  );
}

describe('Upgraded Verification & Peer Benchmark Pages', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('cross-checks context calendar, computes LCD vs bill discrepancy, and saves report status', () => {
    renderRoute('/dashboard/verification');

    // Report picker and automatic context cross-check render
    expect(screen.getByLabelText(/Select saved analysis report to verify/i)).toBeInTheDocument();
    expect(screen.getByText(/01 \/ AUTOMATIC CONTEXT CALENDAR CROSS-CHECK/i)).toBeInTheDocument();

    // Enter LCD readings and billed kWh -> discrepancy calculated
    fireEvent.change(screen.getByLabelText(/PREVIOUS LCD REGISTER/i), {
      target: { value: '14000' },
    });
    fireEvent.change(screen.getByLabelText(/CURRENT LCD REGISTER/i), {
      target: { value: '14180' },
    });
    fireEvent.change(screen.getByLabelText(/UTILITY BILLED USAGE/i), {
      target: { value: '240' },
    });

    const result = screen.getByTestId('lcd-discrepancy-result');
    expect(result).toHaveTextContent('+60 kWh (25%)');
    expect(result).toHaveTextContent(/Observed: 180 kWh/i);

    // Save verification outcome to report
    fireEvent.change(screen.getByLabelText(/Persisted report status/i), {
      target: { value: 'reviewed' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Verification Status to Report/i }));

    expect(screen.getByText(/marked as Reviewed/i)).toBeInTheDocument();
  });

  it('loads real peer benchmark bands and displays all 5 peer comparison metrics', async () => {
    vi.spyOn(api, 'fetchPeerBenchmarks').mockResolvedValue({
      model_version: 'damini-bill-xgb-v1',
      source_dataset: 'SGCC Smart-Meter Usage-Level Bands (peer_ref.joblib)',
      band_count: 2,
      edges: [23.3],
      bands: [
        {
          band_index: 0,
          label: 'Band 0 — Near-Zero / Vacant (≤ 0.5 kWh/mo)',
          min_kwh: 0,
          max_kwh: 0.5,
          mean_kwh: 0,
          monthly_profile: Array(12).fill(0),
        },
        {
          band_index: 6,
          label: 'Band 6 — 183.0–228.3 kWh/mo',
          min_kwh: 183.0,
          max_kwh: 228.3,
          mean_kwh: 199.6,
          monthly_profile: [207, 208, 198, 185, 185, 196, 209, 219, 205, 190, 187, 200],
        },
      ],
      disclaimer: 'Screening aid only.',
    });

    vi.spyOn(api, 'fetchBillSamples').mockResolvedValue([
      {
        key: 'normal',
        label: 'Normal Household (12 Months)',
        description: 'Steady pattern',
        months: [200, 205, 198, 210, 202, 199, 207, 204, 201, 206, 203, 200],
      },
    ]);

    vi.spyOn(api, 'comparePeerBenchmarks').mockResolvedValue({
      model_version: 'damini-bill-xgb-v1',
      matched_band: {
        band_index: 6,
        label: 'Band 6 — 183.0–228.3 kWh/mo',
        min_kwh: 183.0,
        max_kwh: 228.3,
        mean_kwh: 199.6,
        monthly_profile: [207, 208, 198, 185, 185, 196, 209, 219, 205, 190, 187, 200],
      },
      household_mean_kwh: 165.3,
      household_total_kwh: 1983,
      peer_total_kwh: 2394.8,
      chart: {
        months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        values: [210, 198, 205, 190, 220, 230, 215, 200, 90, 80, 75, 70],
        peer_reference: [207, 208, 198, 185, 185, 196, 209, 219, 205, 190, 187, 200],
      },
      peer_metrics: [
        {
          feature: 'vs_peer_level',
          title: 'Annual Usage vs. Peer Tier',
          value: 0.83,
          formatted_value: '83%',
          interpretation: "Your usage is 83% of similar homes' average",
          status: 'aligned',
        },
        {
          feature: 'vs_peer_last3',
          title: 'Last 3 Months vs. Peer Tier',
          value: 0.39,
          formatted_value: '39%',
          interpretation: "Your last 3 months are 39% of similar homes' last 3",
          status: 'divergent',
        },
        {
          feature: 'drop_minus_peer_drop',
          title: 'Recent Shift vs. Peer Shift',
          value: -0.58,
          formatted_value: '-58 pp',
          interpretation: 'Recent 3-month trend dropped 58 percentage points more sharply than peers',
          status: 'divergent',
        },
        {
          feature: 'peer_corr',
          title: 'Seasonal Shape Correlation',
          value: 0.29,
          formatted_value: '+0.29',
          interpretation: 'Your monthly pattern differs from similar homes (match 0.29)',
          status: 'watch',
        },
        {
          feature: 'peer_gap',
          title: 'Average Monthly Peer Gap',
          value: 0.31,
          formatted_value: '31%',
          interpretation: 'Your months differ from similar homes by 31% on average',
          status: 'watch',
        },
      ],
      summary: 'Your 12-month profile matched Band 6 with 2 divergent peer metrics.',
      disclaimer: 'Screening aid only.',
    });

    renderRoute('/dashboard/peer-insights');

    await waitFor(() => {
      expect(screen.getByTestId('matched-peer-band')).toHaveTextContent(
        'Band 6 — 183.0–228.3 kWh/mo'
      );
    });

    expect(screen.getByText('Annual Usage vs. Peer Tier')).toBeInTheDocument();
    expect(screen.getByText('Last 3 Months vs. Peer Tier')).toBeInTheDocument();
    expect(screen.getByText('Recent Shift vs. Peer Shift')).toBeInTheDocument();
    expect(screen.getByText('Seasonal Shape Correlation')).toBeInTheDocument();
    expect(screen.getByText('Average Monthly Peer Gap')).toBeInTheDocument();
    expect(screen.getByText(/Explore All 2 Peer Usage Tiers/i)).toBeInTheDocument();
  });
});
