import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, Activity } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { SplitLines } from '../components/landing/SplitLines';
import { DailyConsumptionCharts } from '../components/workspace/DailyConsumptionCharts';
import { MultiMeterOverlayChart } from '../components/workspace/MultiMeterOverlayChart';
import { SHOWCASE_SCENARIOS } from '../data/landingData';
import { useWorkspace, type HouseholdMeter } from '../context/workspaceStore';
import {
  fetchAllMetersSimultaneously,
  fetchConnectivitySimultaneously,
  type BackendConnectivityStatus,
  type SimultaneousSyncBatch,
} from '../lib/neonApi';

export function DashboardOverviewPage() {
  const { user, reports, intervals, meters, addInterval, isNeonBacked, realtimeStatus } =
    useWorkspace();
  const latest = reports[0];

  const [selectedSourceKey, setSelectedSourceKey] = useState<string>('latest');
  const [syncing, setSyncing] = useState(false);
  const [syncBatch, setSyncBatch] = useState<SimultaneousSyncBatch | null>(null);
  const [connectivity, setConnectivity] = useState<BackendConnectivityStatus | null>(null);
  const [contextSavedBanner, setContextSavedBanner] = useState<string | null>(null);

  const runSimultaneousSync = useCallback(async () => {
    const targetMeters: HouseholdMeter[] =
      meters.length > 0
        ? meters
        : [
            {
              id: user?.meterNumber || 'MTR-DHK-4092',
              label: 'Primary Household Meter',
              meterType: 'Prepaid Smart',
              utility: user?.utility || 'DESCO',
              appliances: 'Refrigerator, ceiling fans, inverter AC',
            },
          ];

    const [conn, batch] = await Promise.all([
      fetchConnectivitySimultaneously(),
      fetchAllMetersSimultaneously(targetMeters, intervals),
    ]);
    setConnectivity(conn);
    setSyncBatch(batch);
  }, [meters, intervals, user?.meterNumber, user?.utility]);

  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      await runSimultaneousSync();
    })();
    return () => {
      active = false;
    };
  }, [runSimultaneousSync]);

  const handleManualSync = () => {
    setSyncing(true);
    void runSimultaneousSync().finally(() => {
      setSyncing(false);
    });
  };

  const handleLogContextWindow = (
    startDate: string,
    endDate: string,
    type: 'vacation' | 'outage'
  ) => {
    addInterval({
      type,
      startDate,
      endDate,
      note:
        type === 'vacation'
          ? 'Marked directly from Overview daily consumption graph'
          : 'Load shedding / outage logged from daily graph',
    });
    setContextSavedBanner(
      `Saved ${type} window (${startDate} to ${endDate}) to Postgres Context Calendar.`
    );
    setTimeout(() => setContextSavedBanner(null), 4000);
  };

  const activeFeed = syncBatch?.feeds.find((f) => `feed:${f.meterId}` === selectedSourceKey);
  const activeReport = reports.find((r) => `report:${r.id}` === selectedSourceKey) ?? latest;
  const activeSeries =
    activeFeed?.scenario.series ?? activeReport?.scenario.series ?? SHOWCASE_SCENARIOS.drop.series;
  const activeTitle = activeFeed
    ? `${activeFeed.label} (${activeFeed.utility})`
    : activeReport
      ? activeReport.title
      : 'Sample Daily Consumption Timeline';

  return (
    <DashboardLayout
      eyebrow="CONSUMER WORKSPACE / OVERVIEW"
      titleLines={[
        { text: user ? `Welcome, ${user.name.split(' ')[0]}.` : 'Household' },
        { text: 'Energy Overview.', indent: true },
      ]}
      subtitle="Review every-day kWh consumption graphs, simultaneous multi-meter feeds, vacation/outage windows, and saved household reports."
    >
      {/* Top KPI Grid + Simultaneous Telemetry Control */}
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-10">
          {/* Simultaneous Sync Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--line)] bg-[#0c0c0b] px-5 py-4 text-[#eeece7]">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#ff4500]">
                <Activity className="h-4 w-4" />
                <span>SIMULTANEOUS TELEMETRY SYNC</span>
              </span>
              <span className="font-mono text-[11px] text-[#b8c0a5]">
                FASTAPI: {connectivity ? (connectivity.fastApiOk ? 'ONLINE' : 'OFFLINE FALLBACK') : 'READY'}
              </span>
              <span className="font-mono text-[11px] text-[#9a9791]">
                NEON REALTIME: {isNeonBacked ? realtimeStatus.toUpperCase() : 'DEMO'}
              </span>
              {syncBatch && (
                <span className="font-mono text-[11px] text-[#eeece7]">
                  SYNCED {syncBatch.feeds.length} METER(S) IN {syncBatch.totalLatencyMs}ms ({syncBatch.syncedAt})
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="inline-flex cursor-pointer items-center gap-2 border border-white/25 bg-white/8 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-white transition-colors hover:border-[#ff4500] hover:bg-[#ff4500] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing All...' : 'Sync All Meters Now'}</span>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <span className="lab-mono text-[var(--color-fg-dim)]">LATEST ASSESSMENT</span>
              <p className="mt-3 font-display text-2xl font-bold text-[#ff4500]">
                {latest ? latest.scenario.statusLabel : 'No Reports'}
              </p>
              <span className="lab-mono mt-2 block text-[10px] text-[var(--color-fg-dim)]">
                {latest ? latest.createdAt : 'Upload a CSV to begin'}
              </span>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <span className="lab-mono text-[var(--color-fg-dim)]">SAVED REPORTS</span>
              <p className="mt-3 font-display text-4xl font-bold tabular-nums text-[var(--color-fg)]">
                {reports.length}
              </p>
              <Link
                to="/dashboard/reports"
                className="lab-mono mt-2 inline-block text-[10px] text-[var(--color-fg)] underline hover:text-[#ff4500]"
              >
                VIEW ALL REPORTS &rarr;
              </Link>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <span className="lab-mono text-[var(--color-fg-dim)]">CONTEXT INTERVALS</span>
              <p className="mt-3 font-display text-4xl font-bold tabular-nums text-[var(--color-fg)]">
                {intervals.length}
              </p>
              <Link
                to="/dashboard/calendar"
                className="lab-mono mt-2 inline-block text-[10px] text-[var(--color-fg)] underline hover:text-[#ff4500]"
              >
                MANAGE VACATIONS / OUTAGES &rarr;
              </Link>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <span className="lab-mono text-[var(--color-fg-dim)]">HOUSEHOLD METERS</span>
              <p className="mt-3 font-display text-4xl font-bold tabular-nums text-[var(--color-fg)]">
                {meters.length}
              </p>
              <Link
                to="/dashboard/meters"
                className="lab-mono mt-2 inline-block text-[10px] text-[var(--color-fg)] underline hover:text-[#ff4500]"
              >
                MANAGE METERS &rarr;
              </Link>
            </div>
          </div>

          {contextSavedBanner && (
            <div className="border border-[#15803d] bg-[#15803d]/15 px-4 py-3 text-xs font-medium text-[var(--color-fg)]">
              {contextSavedBanner}
            </div>
          )}

          {/* Every-Day Consuming Graphs Section */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="lab-mono text-[#ff4500]">DAILY USAGE INSPECTOR</p>
                <h2 className="m-0 font-display text-2xl font-semibold text-[var(--color-fg)]">
                  Every-Day Consumption Breakdown
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="overview-series-select" className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                  DATA SOURCE
                </label>
                <select
                  id="overview-series-select"
                  value={selectedSourceKey}
                  onChange={(e) => setSelectedSourceKey(e.target.value)}
                  className="border border-[var(--line-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-fg)]"
                >
                  <option value="latest">Latest Saved Report</option>
                  {syncBatch?.feeds.map((feed) => (
                    <option key={feed.meterId} value={`feed:${feed.meterId}`}>
                      Live Meter: {feed.label} ({feed.utility})
                    </option>
                  ))}
                  {reports.map((rep) => (
                    <option key={rep.id} value={`report:${rep.id}`}>
                      Report: {rep.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <DailyConsumptionCharts
              title={activeTitle}
              series={activeSeries}
              intervals={intervals}
              onLogContextWindow={handleLogContextWindow}
            />
          </div>

          {/* Simultaneous Multi-Meter Overlay Chart */}
          {syncBatch && syncBatch.feeds.length > 0 && (
            <MultiMeterOverlayChart feeds={syncBatch.feeds} />
          )}

          {/* Quick Actions + Recent Reports List */}
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-5 border border-[var(--line)] bg-[#0c0c0b] p-7 text-[#eeece7] lg:col-span-5">
              <p className="lab-mono text-[#ff4500]">QUICK ACTIONS</p>
              <h2 className="lab-display m-0 text-[clamp(28px,3.2vw,44px)] text-white">
                <SplitLines lines={['Run a fresh', 'consumption check.']} />
              </h2>
              <p className="text-sm leading-relaxed text-[#9a9791]">
                Upload a new daily <code className="text-white">date, kwh</code> CSV export or run a
                simultaneous multi-meter sync. Saved vacation and outage intervals are applied automatically.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <SquaredButton href="/dashboard/analyze" variant="flame">
                  <span>Upload CSV / Batch Sync</span>
                  <ArrowRight className="h-4 w-4" />
                </SquaredButton>
                <SquaredButton href="/dashboard/verification" variant="outline-light">
                  <span>Verification Guide</span>
                </SquaredButton>
              </div>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
                <span className="lab-mono text-[var(--color-fg-dim)]">RECENT ANALYSES</span>
                <Link
                  to="/dashboard/reports"
                  className="lab-mono text-[10px] text-[#ff4500] no-underline hover:underline"
                >
                  SEE ALL
                </Link>
              </div>

              <div className="divide-y divide-[var(--line)]">
                {reports.slice(0, 4).map((rep) => (
                  <Link
                    key={rep.id}
                    to={`/dashboard/reports/${rep.id}`}
                    className="group flex flex-wrap items-center justify-between gap-4 py-4 text-inherit no-underline"
                  >
                    <div>
                      <p className="font-display text-lg font-semibold text-[var(--color-fg)] transition-colors group-hover:text-[#ff4500]">
                        {rep.title}
                      </p>
                      <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                        {rep.sourceName} &bull; {rep.createdAt}
                      </span>
                    </div>
                    <span
                      className={`lab-mono border px-2.5 py-1 text-[10px] ${
                        rep.scenario.statusTone === 'caution'
                          ? 'border-[#ff4500] text-[#ff4500]'
                          : 'border-[var(--line-strong)] text-[var(--color-fg)]'
                      }`}
                    >
                      {rep.scenario.statusLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
