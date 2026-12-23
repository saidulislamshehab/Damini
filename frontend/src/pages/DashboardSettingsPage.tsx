import { useState, type FormEvent } from 'react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { useTheme } from '../context/themeStore';
import {
  useWorkspace,
  type DateFormatOption,
  type DateRangeOption,
} from '../context/workspaceStore';

export function DashboardSettingsPage() {
  const {
    user,
    updateUser,
    preferences,
    updatePreferences,
    reports,
    intervals,
    meters,
  } = useWorkspace();
  const { theme, setTheme } = useTheme();

  const [name, setName] = useState(user?.name ?? '');
  const [city, setCity] = useState(user?.city ?? 'Dhaka');
  const [utility, setUtility] = useState(user?.utility ?? 'DESCO');
  const [meterNumber, setMeterNumber] = useState(user?.meterNumber ?? '');
  const [savedMsg, setSavedMsg] = useState(false);

  const [dateFormat, setDateFormat] = useState<DateFormatOption>(preferences.dateFormat);
  const [defaultDateRange, setDefaultDateRange] = useState<DateRangeOption>(
    preferences.defaultDateRange
  );
  const [reviewAlerts, setReviewAlerts] = useState(preferences.reviewAlerts);
  const [reportAlerts, setReportAlerts] = useState(preferences.reportAlerts);
  const [meterAlerts, setMeterAlerts] = useState(preferences.meterAlerts);
  const [prefSavedMsg, setPrefSavedMsg] = useState(false);

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    void updateUser({ name, city, utility, meterNumber });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
  };

  const handleSavePreferences = (e: FormEvent) => {
    e.preventDefault();
    void updatePreferences({
      dateFormat,
      defaultDateRange,
      reviewAlerts,
      reportAlerts,
      meterAlerts,
    });
    setPrefSavedMsg(true);
    setTimeout(() => setPrefSavedMsg(false), 3000);
  };

  const exportWorkspaceJson = () => {
    const payload = JSON.stringify({ user, preferences, reports, intervals, meters }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'damini_workspace_export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout
      eyebrow="ACCOUNT / PROFILE & PREFERENCES"
      titleLines={[{ text: 'Profile &' }, { text: 'Settings.', indent: true }]}
      subtitle="Manage your household profile, dashboard theme, date preferences, notification alerts, and data export."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-8">
          <div className="grid gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleSaveProfile}
              className="space-y-4 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-6"
            >
              <p className="lab-mono text-[#ff4500]">PROFILE INFORMATION</p>
              <div>
                <label htmlFor="s-name" className="lab-mono block text-[var(--color-fg-dim)]">
                  FULL NAME
                </label>
                <input
                  id="s-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                />
              </div>

              <div>
                <label htmlFor="s-email" className="lab-mono block text-[var(--color-fg-dim)]">
                  EMAIL ADDRESS (MANAGED BY NEON AUTH)
                </label>
                <input
                  id="s-email"
                  type="email"
                  value={user?.email ?? ''}
                  readOnly
                  className="mt-1.5 w-full cursor-not-allowed border border-[var(--line)] bg-[var(--color-base)]/60 px-3 py-2 text-sm text-[var(--color-fg-dim)]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="s-city" className="lab-mono block text-[var(--color-fg-dim)]">
                    CITY / AREA
                  </label>
                  <input
                    id="s-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                  />
                </div>
                <div>
                  <label htmlFor="s-util" className="lab-mono block text-[var(--color-fg-dim)]">
                    PREFERRED UTILITY
                  </label>
                  <select
                    id="s-util"
                    value={utility}
                    onChange={(e) => setUtility(e.target.value)}
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                  >
                    <option value="DESCO">DESCO</option>
                    <option value="DPDC">DPDC</option>
                    <option value="BPDB">BPDB</option>
                    <option value="BREB / Palli Bidyut">BREB / Palli Bidyut</option>
                    <option value="NESCO">NESCO</option>
                    <option value="WZPDCL">WZPDCL</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="s-meter" className="lab-mono block text-[var(--color-fg-dim)]">
                  PRIMARY METER NUMBER
                </label>
                <input
                  id="s-meter"
                  type="text"
                  value={meterNumber}
                  onChange={(e) => setMeterNumber(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                />
              </div>

              <SquaredButton type="submit" variant="ink">
                <span>{savedMsg ? 'Profile Saved' : 'Save Profile'}</span>
              </SquaredButton>
            </form>

            <form
              onSubmit={handleSavePreferences}
              className="space-y-4 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-6"
            >
              <p className="lab-mono text-[#ff4500]">DASHBOARD PREFERENCES</p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="p-theme" className="lab-mono block text-[var(--color-fg-dim)]">
                    THEME MODE
                  </label>
                  <select
                    id="p-theme"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                  >
                    <option value="light">Light Mode</option>
                    <option value="dark">Dark Mode</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="p-date" className="lab-mono block text-[var(--color-fg-dim)]">
                    DATE FORMAT
                  </label>
                  <select
                    id="p-date"
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                  >
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="DD MMM YYYY">DD MMM YYYY</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="p-range" className="lab-mono block text-[var(--color-fg-dim)]">
                  DEFAULT DASHBOARD DATE RANGE
                </label>
                <select
                  id="p-range"
                  value={defaultDateRange}
                  onChange={(e) => setDefaultDateRange(e.target.value as DateRangeOption)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                >
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                  <option value="6m">Last 6 months</option>
                  <option value="12m">Last 12 months</option>
                </select>
              </div>

              <div className="space-y-2 border border-[var(--line)] bg-[var(--color-base)] p-4">
                <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                  NOTIFICATION ALERTS
                </p>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-fg)]">
                  <input
                    type="checkbox"
                    checked={reviewAlerts}
                    onChange={(e) => setReviewAlerts(e.target.checked)}
                    className="accent-[#ff4500]"
                  />
                  <span>Alert when an analysis suggests additional review</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-fg)]">
                  <input
                    type="checkbox"
                    checked={reportAlerts}
                    onChange={(e) => setReportAlerts(e.target.checked)}
                    className="accent-[#ff4500]"
                  />
                  <span>Notify when a report is saved</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-fg)]">
                  <input
                    type="checkbox"
                    checked={meterAlerts}
                    onChange={(e) => setMeterAlerts(e.target.checked)}
                    className="accent-[#ff4500]"
                  />
                  <span>Notify when meters are registered or updated</span>
                </label>
              </div>

              <SquaredButton type="submit" variant="flame">
                <span>{prefSavedMsg ? 'Preferences Saved' : 'Save Preferences'}</span>
              </SquaredButton>
            </form>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8">
            <div className="max-w-2xl">
              <p className="lab-mono text-[var(--color-fg-dim)]">DATA PORTABILITY &amp; PRIVACY</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                Damini never asks for or stores utility portal passwords. Protected account email
                updates must be performed through your authentication provider.
              </p>
            </div>
            <SquaredButton variant="outline" onClick={exportWorkspaceJson}>
              <span>Export Workspace Data (JSON)</span>
            </SquaredButton>
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
