import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Cell,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { CalendarPlus, Download } from 'lucide-react';
import type { ContextInterval } from '../../context/workspaceStore';
import type { ShowcasePoint } from '../../data/landingData';
import {
  buildDailyCsvContent,
  computeDailyMetrics,
  type DailyMetricsRow,
} from '../../lib/dailyAnalytics';
import { useTheme } from '../../context/themeStore';

type ChartTab = 'daily' | 'cumulative' | 'weekday' | 'ledger';
type LedgerFilter = 'all' | 'flagged' | 'above' | 'low';

interface DailyConsumptionChartsProps {
  title: string;
  series: ShowcasePoint[];
  intervals?: ContextInterval[];
  onLogContextWindow?: (startDate: string, endDate: string, type: 'vacation' | 'outage') => void;
}

function barColorForStatus(status: DailyMetricsRow['status'], isDark: boolean) {
  if (status === 'flagged') return '#ff4500';
  if (status === 'vacation') return '#3b82f6';
  if (status === 'outage') return '#71717a';
  return isDark ? '#d9dcd3' : '#141412';
}

export function DailyConsumptionCharts({
  title,
  series,
  intervals = [],
  onLogContextWindow,
}: DailyConsumptionChartsProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const gridStroke = isDark ? 'rgba(238,236,231,0.08)' : 'rgba(20,20,18,0.08)';
  const tickColor = isDark ? '#a1a69b' : '#686560';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0b0c0a' : '#141412',
    border: isDark ? '1px solid rgba(255,255,255,0.16)' : 'none',
    color: '#f5f3f0',
    fontSize: '12px',
  };
  const [activeTab, setActiveTab] = useState<ChartTab>('daily');
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');

  const analytics = useMemo(() => computeDailyMetrics(series, intervals), [series, intervals]);

  const flaggedRange = useMemo(() => {
    const flagged = analytics.rows.filter((r) => r.status === 'flagged');
    if (flagged.length === 0) return null;
    return {
      startDate: flagged[0].date,
      endDate: flagged[flagged.length - 1].date,
    };
  }, [analytics.rows]);

  const filteredLedgerRows = useMemo(() => {
    return analytics.rows.filter((row) => {
      if (ledgerFilter === 'flagged') return row.status === 'flagged';
      if (ledgerFilter === 'above') return row.deltaPct > 15;
      if (ledgerFilter === 'low') return row.deltaPct < -35;
      return true;
    });
  }, [analytics.rows, ledgerFilter]);

  const handleDownloadDailyCsv = () => {
    const csv = buildDailyCsvContent(analytics.rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_daily_metrics.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (analytics.rows.length === 0) {
    return (
      <div className="border border-[var(--line)] bg-[var(--color-surface)] p-8 text-sm text-[var(--color-fg-dim)]">
        No daily readings available yet. Upload a CSV or run Simultaneous Auto-Fetch to render every-day graphs.
      </div>
    );
  }

  return (
    <div className="border border-[var(--line)] bg-[var(--color-surface)]">
      {/* Header + View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] px-6 py-5">
        <div>
          <p className="lab-mono text-[#ff4500]">EVERY-DAY CONSUMPTION TELEMETRY ({analytics.rows.length} DAYS)</p>
          <h3 className="mt-1 font-display text-xl font-semibold text-[var(--color-fg)]">{title}</h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'daily', label: 'Every-Day Bars' },
              { id: 'cumulative', label: 'Cumulative kWh' },
              { id: 'weekday', label: 'Weekday Pattern' },
              { id: 'ledger', label: 'Day-by-Day Table' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
                activeTab === tab.id
                  ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                  : 'border border-[var(--line)] bg-[var(--color-base)] text-[var(--color-fg)] hover:border-[var(--color-fg)]'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleDownloadDailyCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-[#ff4500]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Daily Summary Metrics Row */}
      <div className="grid grid-cols-2 divide-x divide-y divide-[var(--line)] border-b border-[var(--line)] lg:grid-cols-5 lg:divide-y-0">
        <div className="p-4 sm:p-5">
          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">TOTAL RECORDED</span>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[var(--color-fg)]">
            {analytics.totalKwh} kWh
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">DAILY AVERAGE</span>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[var(--color-fg)]">
            {analytics.avgDailyKwh} kWh
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">PEAK DAY</span>
          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[var(--color-fg)]">
            {analytics.peakDay ? `${analytics.peakDay.kwh} kWh` : '—'}
          </p>
          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
            {analytics.peakDay ? `${analytics.peakDay.date} (${analytics.peakDay.dayOfWeek})` : ''}
          </span>
        </div>
        <div className="p-4 sm:p-5">
          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">LOWEST DAY</span>
          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[#ff4500]">
            {analytics.lowestDay ? `${analytics.lowestDay.kwh} kWh` : '—'}
          </p>
          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
            {analytics.lowestDay ? `${analytics.lowestDay.date} (${analytics.lowestDay.dayOfWeek})` : ''}
          </span>
        </div>
        <div className="col-span-2 p-4 sm:p-5 lg:col-span-1">
          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">EST. ENERGY SLAB*</span>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[var(--color-fg)]">
            ৳{analytics.estimatedEnergyChargeBdt.toLocaleString()}
          </p>
          <span className="block text-[10px] text-[var(--color-fg-dim)]">
            *Illustrative LT-A energy slab (excl. VAT)
          </span>
        </div>
      </div>

      {/* Main Chart / Table Area */}
      <div className="p-5 sm:p-7">
        {activeTab === 'daily' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--color-fg-dim)]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-[var(--color-fg)]" /> Normal Day
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-[#ff4500]" /> Flagged Anomaly ({analytics.flaggedCount}d)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-[#3b82f6]" /> Vacation / Context
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 bg-[#22c55e]" /> 7-Day Rolling Mean
                </span>
              </div>

              {flaggedRange && onLogContextWindow && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onLogContextWindow(flaggedRange.startDate, flaggedRange.endDate, 'vacation')}
                    className="inline-flex cursor-pointer items-center gap-1 border border-[var(--line-strong)] bg-[var(--color-base)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#2563eb] hover:text-[#2563eb]"
                  >
                    <CalendarPlus className="h-3 w-3" />
                    <span>Mark {flaggedRange.startDate}..{flaggedRange.endDate} as Vacation</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLogContextWindow(flaggedRange.startDate, flaggedRange.endDate, 'outage')}
                    className="inline-flex cursor-pointer items-center gap-1 border border-[var(--line-strong)] bg-[var(--color-base)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-[#ff4500]"
                  >
                    <CalendarPlus className="h-3 w-3" />
                    <span>Mark as Outage</span>
                  </button>
                </div>
              )}
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={analytics.rows} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: tickColor }}
                    tickFormatter={(val: string) => val.slice(5)}
                  />
                  <YAxis tick={{ fontSize: 10, fill: tickColor }} unit=" kWh" />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value, name) => [`${value} kWh`, String(name)]}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="kwh" name="Daily kWh" radius={[2, 2, 0, 0]}>
                    {analytics.rows.map((row) => (
                      <Cell key={row.date} fill={barColorForStatus(row.status, isDark)} />
                    ))}
                  </Bar>
                  <Line
                    type="monotone"
                    dataKey="rolling7d"
                    name="7-Day Rolling Mean"
                    stroke={isDark ? '#22c55e' : '#15803d'}
                    strokeWidth={2.2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="baseline"
                    name="Household Baseline"
                    stroke={tickColor}
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab === 'cumulative' && (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.rows} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: tickColor }}
                  tickFormatter={(val: string) => val.slice(5)}
                />
                <YAxis tick={{ fontSize: 10, fill: tickColor }} unit=" kWh" />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area
                  type="monotone"
                  dataKey="cumulativeKwh"
                  name="Cumulative Recorded (kWh)"
                  stroke="#ff4500"
                  fill="rgba(255,69,0,0.18)"
                  strokeWidth={2.2}
                />
                <Line
                  type="monotone"
                  dataKey="cumulativeBaseline"
                  name="Expected Cumulative Baseline (kWh)"
                  stroke={isDark ? '#eeece7' : '#141412'}
                  strokeDasharray="5 5"
                  strokeWidth={1.8}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {activeTab === 'weekday' && (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.weekdayBreakdown} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis tick={{ fontSize: 10, fill: tickColor }} unit=" kWh" />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="avgKwh"
                  name="Mean Weekday kWh"
                  fill={isDark ? '#d1d5db' : '#182113'}
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {activeTab === 'ledger' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: `All Days (${analytics.rows.length})` },
                  { id: 'flagged', label: `Flagged (${analytics.flaggedCount})` },
                  { id: 'above', label: 'Above Baseline (+15%)' },
                  { id: 'low', label: 'Sharp Dips (-35%)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLedgerFilter(f.id)}
                  className={`cursor-pointer px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] ${
                    ledgerFilter === f.id
                      ? 'bg-[#ff4500] text-white'
                      : 'border border-[var(--line)] text-[var(--color-fg)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="max-h-72 overflow-auto border border-[var(--line)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[#141412] font-mono text-[10px] uppercase tracking-[0.08em] text-[#f5f3f0]">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Day</th>
                    <th className="px-3 py-2.5">Recorded</th>
                    <th className="px-3 py-2.5">Baseline</th>
                    <th className="px-3 py-2.5">7d Mean</th>
                    <th className="px-3 py-2.5">Delta</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] bg-[var(--color-base)]">
                  {filteredLedgerRows.map((row) => (
                    <tr key={row.date} className="hover:bg-[var(--color-surface)]">
                      <td className="px-3 py-2 font-mono tabular-nums">{row.date}</td>
                      <td className="px-3 py-2 text-[var(--color-fg-dim)]">{row.dayOfWeek}</td>
                      <td className="px-3 py-2 font-semibold tabular-nums">{row.kwh} kWh</td>
                      <td className="px-3 py-2 tabular-nums text-[var(--color-fg-dim)]">{row.baseline} kWh</td>
                      <td className="px-3 py-2 tabular-nums text-[var(--color-fg-dim)]">{row.rolling7d} kWh</td>
                      <td
                        className={`px-3 py-2 font-mono tabular-nums ${
                          row.deltaPct < -35
                            ? 'text-[#ff4500]'
                            : row.deltaPct > 15
                              ? 'text-[#2563eb]'
                              : 'text-[var(--color-fg)]'
                        }`}
                      >
                        {row.deltaPct > 0 ? `+${row.deltaPct}%` : `${row.deltaPct}%`}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`lab-mono inline-block border px-1.5 py-0.5 text-[9px] uppercase ${
                            row.status === 'flagged'
                              ? 'border-[#ff4500] text-[#ff4500]'
                              : row.status === 'vacation' || row.status === 'outage'
                                ? 'border-[#2563eb] text-[#2563eb]'
                                : 'border-[var(--line)] text-[var(--color-fg-dim)]'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
