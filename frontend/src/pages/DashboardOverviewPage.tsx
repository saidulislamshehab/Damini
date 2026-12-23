import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, Activity, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { SplitLines } from '../components/landing/SplitLines';
import { DailyConsumptionCharts } from '../components/workspace/DailyConsumptionCharts';
import { MultiMeterOverlayChart } from '../components/workspace/MultiMeterOverlayChart';
import { SimulationLivePanel } from '../components/workspace/SimulationLivePanel';
import { SHOWCASE_SCENARIOS } from '../data/landingData';
import { useWorkspace, type HouseholdMeter } from '../context/workspaceStore';
import {
  fetchAllMetersSimultaneously,
  fetchConnectivitySimultaneously,
  type BackendConnectivityStatus,
  type SimultaneousSyncBatch,
} from '../lib/neonApi';

type RangeKey = '7d' | '30d' | '90d' | '6m' | '12m' | 'custom';

export function DashboardOverviewPage() {
  const {
    user,
    preferences,
    reports,
    intervals,
    meters,
    notifications,
    addInterval,
    isNeonBacked,
    realtimeStatus,
  } = useWorkspace();
  const latest = reports[0];

  const [rangeKey, setRangeKey] = useState<RangeKey>(preferences.defaultDateRange || '30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [selectedSourceKey, setSelectedSourceKey] = useState<string>('latest');
  const [syncing, setSyncing] = useState(false);
  const [syncBatch, setSyncBatch] = useState<SimultaneousSyncBatch | null>(null);
  const [connectivity, setConnectivity] = useState<BackendConnectivityStatus | null>(null);
  const [contextSavedBanner, setContextSavedBanner] = useState<string | null>(null);
  const [showSimulator, setShowSimulator] = useState(false);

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
    void runSimultaneousSync().finally(() => setSyncing(false));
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
      `Saved ${type} window (${startDate} to ${endDate}) to Context Calendar.`
    );
    setTimeout(() => setContextSavedBanner(null), 4000);
  };

  const activeFeed = syncBatch?.feeds.find((f) => `feed:${f.meterId}` === selectedSourceKey);
  const activeReport = reports.find((r) => `report:${r.id}` === selectedSourceKey) ?? latest;
  const rawActiveSeries =
    activeFeed?.scenario.series ?? activeReport?.scenario.series ?? SHOWCASE_SCENARIOS.drop.series;
  const activeTitle = activeFeed
    ? `${activeFeed.label} (${activeFeed.utility})`
    : activeReport
      ? activeReport.title
      : 'Sample Daily Consumption Timeline';

  // Apply selected date-range filter to real consumption series (no fabricated data)
  const filteredSeries = useMemo(() => {
    if (rangeKey === 'custom') {
      return rawActiveSeries.filter((pt) => {
        if (customStart && pt.date < customStart) return false;
        if (customEnd && pt.date > customEnd) return false;
        return true;
      });
    }
    const dayCounts: Record<Exclude<RangeKey, 'custom'>, number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '6m': 180,
      '12m': 365,
    };
    return rawActiveSeries.slice(-dayCounts[rangeKey]);
  }, [rawActiveSeries, rangeKey, customStart, customEnd]);

  const stats = useMemo(() => {
    const valid = filteredSeries.map((p) => p.kwh).filter((v) => Number.isFinite(v));
    if (valid.length === 0) {
      return { hasData: false, total: null, avg: null, max: null, min: null };
    }
    const total = valid.reduce((a, b) => a + b, 0);
    return {
      hasData: true,
      total: total.toFixed(1),
      avg: (total / valid.length).toFixed(1),
      max: Math.max(...valid).toFixed(1),
      min: Math.min(...valid).toFixed(1),
    };
  }, [filteredSeries]);

  const reviewCount = reports.filter(
    (r) => r.status === 'needs_review' || r.scenario.statusTone === 'caution'
  ).length;

  const recentActivities = useMemo(() => {
    const items = [
      ...reports.slice(0, 4).map((r) => ({
        id: `rep-${r.id}`,
        title: `Analysis saved: ${r.title}`,
        time: r.createdAt,
        link: `/dashboard/reports/${r.id}`,
        tag: 'REPORT',
      })),
      ...meters.slice(0, 2).map((m) => ({
        id: `mtr-${m.id}`,
        title: `Meter registered: ${m.label} (${m.utility})`,
        time: m.createdAt?.slice(0, 10) || '—',
        link: `/dashboard/meters/${m.id}`,
        tag: 'METER',
      })),
      ...intervals.slice(0, 2).map((i) => ({
        id: `int-${i.id}`,
        title: `Logged ${i.type.replace('_', ' ')}: ${i.startDate} → ${i.endDate}`,
        time: i.startDate,
        link: '/dashboard/calendar',
        tag: 'CONTEXT',
      })),
      ...notifications.slice(0, 2).map((n) => ({
        id: `ntf-${n.id}`,
        title: n.title,
        time: n.createdAt.slice(0, 10),
        link: n.link || '/dashboard/notifications',
        tag: 'ALERT',
      })),
    ];
    return items.slice(0, 8);
  }, [reports, meters, intervals, notifications]);

  return (
    <DashboardLayout
      eyebrow="OVERVIEW / DASHBOARD HOME"
      titleLines={[
        { text: user ? `Welcome, ${user.name.split(' ')[0]}.` : 'Household' },
        { text: 'Energy Overview.', indent: true },
      ]}
      subtitle="Monitor daily kWh consumption, meter profiles, analysis history, vacation/outage context, and review notifications."
    >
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

          {/* Date Range Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--line)] bg-[var(--color-surface)] px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['7d', '30d', '90d', '6m', '12m', 'custom'] as RangeKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRangeKey(key)}
                  className={`cursor-pointer px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] ${
                    rangeKey === key
                      ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                      : 'border border-[var(--line)] text-[var(--color-fg)] hover:border-[#ff4500]'
                  }`}
                >
                  {key === 'custom' ? 'Custom' : `Last ${key}`}
                </button>
              ))}
            </div>

            {rangeKey === 'custom' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  aria-label="Custom range start"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="border border-[var(--line-strong)] bg-[var(--color-base)] px-2.5 py-1 text-xs"
                />
                <span className="text-xs text-[var(--color-fg-dim)]">to</span>
                <input
                  type="date"
                  aria-label="Custom range end"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="border border-[var(--line-strong)] bg-[var(--color-base)] px-2.5 py-1 text-xs"
                />
              </div>
            )}
          </div>

          {/* 8 Summary KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">TOTAL CONSUMPTION</span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--color-fg)]">
                {stats.hasData ? `${stats.total} kWh` : 'Insufficient data'}
              </p>
              <span className="lab-mono mt-1 block text-[10px] text-[var(--color-fg-dim)]">
                {filteredSeries.length} day(s) in range
              </span>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">AVERAGE DAILY</span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--color-fg)]">
                {stats.hasData ? `${stats.avg} kWh` : '—'}
              </p>
              <span className="lab-mono mt-1 block text-[10px] text-[var(--color-fg-dim)]">
                Per recorded day
              </span>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">HIGHEST RECORDED</span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--color-fg)]">
                {stats.hasData ? `${stats.max} kWh` : '—'}
              </p>
              <span className="lab-mono mt-1 block text-[10px] text-[var(--color-fg-dim)]">
                Peak day in period
              </span>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">LOWEST RECORDED</span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--color-fg)]">
                {stats.hasData ? `${stats.min} kWh` : '—'}
              </p>
              <span className="lab-mono mt-1 block text-[10px] text-[var(--color-fg-dim)]">
                Lowest day in period
              </span>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">REGISTERED METERS</span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--color-fg)]">
                {meters.length}
              </p>
              <Link to="/dashboard/meters" className="lab-mono mt-1 inline-block text-[10px] underline hover:text-[#ff4500]">
                MANAGE METERS &rarr;
              </Link>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">COMPLETED ANALYSES</span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--color-fg)]">
                {reports.length}
              </p>
              <Link to="/dashboard/reports" className="lab-mono mt-1 inline-block text-[10px] underline hover:text-[#ff4500]">
                VIEW ALL REPORTS &rarr;
              </Link>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">REQUIRES REVIEW</span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#ff4500]">
                {reviewCount}
              </p>
              <span className="lab-mono mt-1 block text-[10px] text-[var(--color-fg-dim)]">
                Flagged patterns to check
              </span>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">LATEST ANALYSIS</span>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[var(--color-fg)]">
                {latest ? latest.createdAt : 'None yet'}
              </p>
              <span className="lab-mono mt-1 block text-[10px] text-[var(--color-fg-dim)]">
                {latest ? latest.scenario.statusLabel : 'Run an analysis to begin'}
              </span>
            </div>
          </div>

          {contextSavedBanner && (
            <div className="border border-[#15803d] bg-[#15803d]/15 px-4 py-3 text-xs font-medium text-[var(--color-fg)]">
              {contextSavedBanner}
            </div>
          )}

          {/* 3-Step Homeowner Quick Start Strip */}
          <div className="grid gap-3 border border-[var(--line)] bg-[var(--color-surface)] p-4 sm:grid-cols-3">
            <Link
              to="/dashboard/meters"
              className="group flex items-center justify-between border border-[var(--line)] bg-[var(--color-base)] px-4 py-3 text-inherit no-underline transition-colors hover:border-[#ff4500]"
            >
              <div>
                <p className="lab-mono text-[10px] text-[#ff4500]">STEP 01</p>
                <p className="mt-0.5 font-display text-sm font-semibold text-[var(--color-fg)] group-hover:text-[#ff4500]">
                  Add Household Meter ({meters.length})
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--color-fg-dim)] group-hover:text-[#ff4500]" />
            </Link>
            <Link
              to="/dashboard/analyze"
              className="group flex items-center justify-between border border-[var(--line)] bg-[var(--color-base)] px-4 py-3 text-inherit no-underline transition-colors hover:border-[#ff4500]"
            >
              <div>
                <p className="lab-mono text-[10px] text-[#ff4500]">STEP 02</p>
                <p className="mt-0.5 font-display text-sm font-semibold text-[var(--color-fg)] group-hover:text-[#ff4500]">
                  Check Last 12 Monthly Bills (Live AI)
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--color-fg-dim)] group-hover:text-[#ff4500]" />
            </Link>
            <Link
              to="/dashboard/verification"
              className="group flex items-center justify-between border border-[var(--line)] bg-[var(--color-base)] px-4 py-3 text-inherit no-underline transition-colors hover:border-[#ff4500]"
            >
              <div>
                <p className="lab-mono text-[10px] text-[#ff4500]">STEP 03</p>
                <p className="mt-0.5 font-display text-sm font-semibold text-[var(--color-fg)] group-hover:text-[#ff4500]">
                  Verify &amp; Export Utility Packet
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--color-fg-dim)] group-hover:text-[#ff4500]" />
            </Link>
          </div>

          {/* Collapsible Live Telemetry Stream & ML Engine */}
          <div className="border border-[var(--line)] bg-[var(--color-surface)]">
            <button
              type="button"
              onClick={() => setShowSimulator((prev) => !prev)}
              aria-expanded={showSimulator}
              className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[var(--color-raise)]"
            >
              <div>
                <span className="lab-mono text-[10px] text-[#ff4500]">
                  REAL-TIME TELEMETRY &amp; ML ENGINE
                </span>
                <p className="mt-0.5 font-display text-base font-semibold text-[var(--color-fg)]">
                  Live 10-Minute Meter Stream &amp; XGBoost Inference Monitor
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase text-[var(--color-fg-dim)]">
                <span>{showSimulator ? 'Hide' : 'Expand'}</span>
                {showSimulator ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </span>
            </button>
            {showSimulator && (
              <div className="border-t border-[var(--line)] p-4">
                <SimulationLivePanel />
              </div>
            )}
          </div>

          {/* Every-Day Consumption Graphs Section */}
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
              series={filteredSeries}
              intervals={intervals}
              onLogContextWindow={handleLogContextWindow}
            />
          </div>

          {syncBatch && syncBatch.feeds.length > 0 && (
            <MultiMeterOverlayChart feeds={syncBatch.feeds} />
          )}

          {/* Quick Actions + Recent Activity Feed */}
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
                <span className="inline-flex items-center gap-2 lab-mono text-[var(--color-fg-dim)]">
                  <Clock className="h-3.5 w-3.5 text-[#ff4500]" />
                  RECENT ACTIVITY
                </span>
                <Link
                  to="/dashboard/notifications"
                  className="lab-mono text-[10px] text-[#ff4500] no-underline hover:underline"
                >
                  NOTIFICATIONS
                </Link>
              </div>

              {recentActivities.length === 0 ? (
                <p className="py-8 text-sm text-[var(--color-fg-dim)]">No recent activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {recentActivities.map((act) => (
                    <Link
                      key={act.id}
                      to={act.link}
                      className="group flex flex-wrap items-center justify-between gap-4 py-3.5 text-inherit no-underline"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-base font-semibold text-[var(--color-fg)] group-hover:text-[#ff4500]">
                          {act.title}
                        </p>
                        <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                          {act.time}
                        </span>
                      </div>
                      <span className="lab-mono border border-[var(--line)] px-2 py-0.5 text-[9px] text-[var(--color-fg-dim)]">
                        {act.tag}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
