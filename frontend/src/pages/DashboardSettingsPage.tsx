import { useState, type FormEvent } from 'react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { useWorkspace } from '../context/workspaceStore';

export function DashboardSettingsPage() {
  const { user, updateUser, reports, intervals, meters } = useWorkspace();
  const [name, setName] = useState(user?.name ?? 'Rahim Uddin');
  const [city, setCity] = useState(user?.city ?? 'Dhaka');
  const [utility, setUtility] = useState(user?.utility ?? 'DESCO');
  const [meterNumber, setMeterNumber] = useState(user?.meterNumber ?? 'MTR-DHK-4092');
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    updateUser({ name, city, utility, meterNumber });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
  };

  const exportWorkspaceJson = () => {
    const payload = JSON.stringify({ user, reports, intervals, meters }, null, 2);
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
      eyebrow="WORKSPACE / ACCOUNT & PRIVACY"
      titleLines={[{ text: 'Account &' }, { text: 'Data Privacy.', indent: true }]}
      subtitle="Manage your household profile preferences, export your demo analysis history, and review privacy commitments."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="space-y-4 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-6"
          >
            <p className="lab-mono text-[#ff4500]">PROFILE SETTINGS</p>
            <div>
              <label htmlFor="s-name" className="lab-mono block text-[var(--color-fg-dim)]">
                DISPLAY NAME
              </label>
              <input
                id="s-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm"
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
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-util" className="lab-mono block text-[var(--color-fg-dim)]">
                  UTILITY CONTEXT
                </label>
                <select
                  id="s-util"
                  value={utility}
                  onChange={(e) => setUtility(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm"
                >
                  <option value="DESCO">DESCO</option>
                  <option value="DPDC">DPDC</option>
                  <option value="BPDB">BPDB</option>
                  <option value="BREB">BREB</option>
                  <option value="NESCO">NESCO</option>
                  <option value="WZPDCL">WZPDCL</option>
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
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm"
              />
            </div>

            <SquaredButton type="submit" variant="ink">
              <span>{savedMsg ? 'Preferences Saved' : 'Save Preferences'}</span>
            </SquaredButton>
          </form>

          <div className="space-y-5 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-6">
            <p className="lab-mono text-[var(--color-fg-dim)]">DATA PORTABILITY &amp; PRIVACY</p>
            <p className="text-sm leading-relaxed text-[var(--color-fg-dim)]">
              Damini does not collect utility portal passwords or share your household data with
              third parties. Export your saved reports and logged vacation/outage intervals anytime.
            </p>
            <SquaredButton variant="outline" onClick={exportWorkspaceJson}>
              <span>Export Workspace Data (JSON)</span>
            </SquaredButton>
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
