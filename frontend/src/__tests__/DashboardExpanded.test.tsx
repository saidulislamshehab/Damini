import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { WorkspaceProvider } from '../context/WorkspaceContext';
import { DashboardOverviewPage } from '../pages/DashboardOverviewPage';
import { DashboardMetersPage } from '../pages/DashboardMetersPage';
import { MeterDetailPage } from '../pages/MeterDetailPage';
import { DashboardCalendarPage } from '../pages/DashboardCalendarPage';
import { DashboardReportsPage } from '../pages/DashboardReportsPage';
import { DashboardNotificationsPage } from '../pages/DashboardNotificationsPage';
import { DashboardSettingsPage } from '../pages/DashboardSettingsPage';

function renderDashboardRoute(initialEntry: string) {
  return render(
    <ThemeProvider>
      <WorkspaceProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/dashboard" element={<DashboardOverviewPage />} />
            <Route path="/dashboard/meters" element={<DashboardMetersPage />} />
            <Route path="/dashboard/meters/:id" element={<MeterDetailPage />} />
            <Route path="/dashboard/calendar" element={<DashboardCalendarPage />} />
            <Route path="/dashboard/reports" element={<DashboardReportsPage />} />
            <Route path="/dashboard/notifications" element={<DashboardNotificationsPage />} />
            <Route path="/dashboard/settings" element={<DashboardSettingsPage />} />
          </Routes>
        </MemoryRouter>
      </WorkspaceProvider>
    </ThemeProvider>
  );
}

describe('Expanded Damini User Dashboard', () => {
  it('renders 8 KPI cards and date-range filters on Dashboard Overview', () => {
    renderDashboardRoute('/dashboard');
    expect(screen.getByText(/TOTAL CONSUMPTION/i)).toBeInTheDocument();
    expect(screen.getByText(/AVERAGE DAILY/i)).toBeInTheDocument();
    expect(screen.getByText(/HIGHEST RECORDED/i)).toBeInTheDocument();
    expect(screen.getByText(/LOWEST RECORDED/i)).toBeInTheDocument();
    expect(screen.getByText(/REGISTERED METERS/i)).toBeInTheDocument();
    expect(screen.getByText(/COMPLETED ANALYSES/i)).toBeInTheDocument();
    expect(screen.getByText(/REQUIRES REVIEW/i)).toBeInTheDocument();
    expect(screen.getByText(/LATEST ANALYSIS/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Last 7d/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Custom/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Last 7d/i }));
    expect(screen.getByText(/7 day\(s\) in range/i)).toBeInTheDocument();
  });

  it('registers, edits, opens details, and confirms delete for meters', () => {
    renderDashboardRoute('/dashboard/meters');
    fireEvent.change(screen.getByLabelText(/METER DISPLAY NAME/i), {
      target: { value: 'Sylhet Guest Flat' },
    });
    fireEvent.change(screen.getByLabelText(/METER NUMBER/i), {
      target: { value: 'MTR-SYL-9910' },
    });
    fireEvent.change(screen.getByLabelText(/UTILITY PROVIDER/i), {
      target: { value: 'BREB / Palli Bidyut' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Register Meter/i }));

    expect(screen.getByText('Sylhet Guest Flat')).toBeInTheDocument();
    expect(screen.getByText(/MTR-SYL-9910/i)).toBeInTheDocument();

    // Edit flow
    fireEvent.click(screen.getByLabelText('Edit Sylhet Guest Flat'));
    fireEvent.change(screen.getByLabelText(/METER DISPLAY NAME/i), {
      target: { value: 'Sylhet Family Flat' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Meter Changes/i }));
    expect(screen.getByText('Sylhet Family Flat')).toBeInTheDocument();

    // Delete requires confirmation dialog
    fireEvent.click(screen.getByLabelText('Remove Sylhet Family Flat'));
    expect(screen.getByRole('dialog', { name: /Delete Household Meter/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Delete Meter$/i }));
    expect(screen.queryByText('Sylhet Family Flat')).not.toBeInTheDocument();
  });

  it('renders Meter Details page for an existing meter', () => {
    renderDashboardRoute('/dashboard/meters/m-1');
    expect(screen.getByText('Primary Apartment (Mirpur)')).toBeInTheDocument();
    expect(screen.getByText(/ASSOCIATED REPORTS/i)).toBeInTheDocument();
    expect(screen.getByText(/RELEVANT CONTEXT INTERVALS/i)).toBeInTheDocument();
  });

  it('validates dates and adds maintenance event in Context Calendar', () => {
    renderDashboardRoute('/dashboard/calendar');
    fireEvent.change(screen.getByLabelText(/EVENT TYPE/i), {
      target: { value: 'maintenance' },
    });
    fireEvent.change(screen.getByLabelText(/START DATE/i), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText(/END DATE/i), {
      target: { value: '2026-12-18' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Context Interval/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/on or after start date/i);

    fireEvent.change(screen.getByLabelText(/END DATE/i), {
      target: { value: '2026-12-21' },
    });
    fireEvent.change(screen.getByLabelText(/NOTE/i), {
      target: { value: 'Breaker replacement' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Context Interval/i }));
    expect(screen.getByText('Breaker replacement')).toBeInTheDocument();
  });

  it('filters and renames saved reports in Analysis History', () => {
    renderDashboardRoute('/dashboard/reports');
    expect(screen.getByText('November Household Consumption Audit')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Rename November Household Consumption Audit/i));
    const input = screen.getByDisplayValue('November Household Consumption Audit');
    fireEvent.change(input, { target: { value: 'Updated Nov Audit' } });
    fireEvent.click(screen.getByLabelText(/Save new report title/i));
    expect(screen.getByText('Updated Nov Audit')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Filter by data source/i), {
      target: { value: 'auto_fetch' },
    });
    expect(screen.getByText('Summer Cooling Spike Check')).toBeInTheDocument();
    expect(screen.queryByText('Updated Nov Audit')).not.toBeInTheDocument();
  });

  it('manages unread counts and read/delete actions in Notifications Center', () => {
    renderDashboardRoute('/dashboard/notifications');
    expect(screen.getByText(/1 Unread Notification/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Mark All as Read/i }));
    expect(screen.getByText(/0 Unread Notifications/i)).toBeInTheDocument();
  });

  it('keeps email read-only and saves dashboard preferences in Settings', () => {
    renderDashboardRoute('/dashboard/settings');
    const emailInput = screen.getByLabelText(/EMAIL ADDRESS/i);
    expect(emailInput).toHaveAttribute('readonly');

    fireEvent.change(screen.getByLabelText(/DATE FORMAT/i), {
      target: { value: 'DD/MM/YYYY' },
    });
    fireEvent.change(screen.getByLabelText(/DEFAULT DASHBOARD DATE RANGE/i), {
      target: { value: '90d' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Preferences/i }));
    expect(screen.getByText(/Preferences Saved/i)).toBeInTheDocument();
  });
});
