import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ArrowUpRight, GitCompare } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { useWorkspace } from '../context/workspaceStore';
import { useTheme } from '../context/themeStore';

type FilterType = 'all' | 'caution' | 'normal';

export function DashboardReportsPage() {
  const { reports, deleteReport } = useWorkspace();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [filter, setFilter] = useState<FilterType>('all');
  const [query, setQuery] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparedReports = useMemo(
    () => compareIds.map((id) => reports.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [compareIds, reports]
  );

  const comparisonSeries = useMemo(() => {
    if (comparedReports.length !== 2) return [];
    const [a, b] = comparedReports;
    const maxLen = Math.max(a.scenario.series.length, b.scenario.series.length);
    const out: Array<Record<string, string | number>> = [];
    for (let i = 0; i < maxLen; i += 1) {
      out.push({
        dayIndex: `Day ${i + 1}`,
        reportA: a.scenario.series[i]?.kwh ?? 0,
        reportB: b.scenario.series[i]?.kwh ?? 0,
      });
    }
    return out;
  }, [comparedReports]);

  const filtered = reports.filter((r) => {
    const matchesTone = filter === 'all' || r.scenario.statusTone === filter;
    const matchesQuery =
      !query.trim() ||
      r.title.toLowerCase().includes(query.toLowerCase()) ||
      r.sourceName.toLowerCase().includes(query.toLowerCase());
    return matchesTone && matchesQuery;
  });

  return (
    <DashboardLayout
      eyebrow="WORKSPACE / SAVED ANALYSES"
      titleLines={[{ text: 'Analysis' }, { text: 'History.', indent: true }]}
      subtitle="Browse, filter, open, or print past daily kWh assessments for your household."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--line)] bg-[var(--color-surface)] p-4">
            <div className="flex flex-wrap gap-2">
              {(['all', 'caution', 'normal'] as FilterType[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`cursor-pointer px-3.5 py-2 font-mono text-xs uppercase tracking-[0.12em] ${
                    filter === tab
                      ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                      : 'border border-[var(--line)] text-[var(--color-fg)]'
                  }`}
                >
                  {tab === 'all' ? 'All Reports' : tab === 'caution' ? 'Flagged / Notice' : 'Normal'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title or CSV..."
                className="border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
              />
              <SquaredButton href="/dashboard/analyze" variant="flame" className="[--button-046-padding:0.7em_1.05em]">
                <span className="text-xs">New Analysis</span>
              </SquaredButton>
            </div>
          </div>

          <div className="divide-y divide-[var(--line)] border border-[var(--line)] bg-[var(--color-surface)]">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--color-fg-dim)]">
                No matching analysis reports found.
              </div>
            ) : (
              filtered.map((rep) => (
                <div
                  key={rep.id}
                  className="grid items-center gap-4 p-5 sm:grid-cols-12 sm:px-7"
                >
                  <div className="sm:col-span-5">
                    <Link
                      to={`/dashboard/reports/${rep.id}`}
                      className="font-display text-xl font-semibold text-[var(--color-fg)] no-underline hover:text-[#ff4500]"
                    >
                      {rep.title}
                    </Link>
                    <p className="lab-mono mt-1 text-[10px] text-[var(--color-fg-dim)]">
                      {rep.sourceName} &bull; {rep.createdAt}
                    </p>
                  </div>

                  <div className="sm:col-span-3">
                    <span
                      className={`lab-mono inline-block border px-2.5 py-1 text-[10px] ${
                        rep.scenario.statusTone === 'caution'
                          ? 'border-[#ff4500] text-[#ff4500]'
                          : 'border-[var(--line-strong)] text-[#15803d]'
                      }`}
                    >
                      {rep.scenario.statusLabel}
                    </span>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="lab-mono block text-[10px] text-[var(--color-fg-dim)]">
                      COMPLETENESS
                    </span>
                    <span className="font-display text-base font-bold tabular-nums">
                      {rep.scenario.completenessPct}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(rep.id)}
                      className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] ${
                        compareIds.includes(rep.id)
                          ? 'border-[#ff4500] bg-[#ff4500] text-white'
                          : 'border-[var(--line)] text-[var(--color-fg-dim)] hover:border-[var(--color-fg)] hover:text-[var(--color-fg)]'
                      }`}
                    >
                      <GitCompare className="h-3 w-3" />
                      <span>{compareIds.includes(rep.id) ? 'Selected' : 'Compare'}</span>
                    </button>
                    <Link
                      to={`/dashboard/reports/${rep.id}`}
                      className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.1em] text-[var(--color-fg)] no-underline hover:text-[#ff4500]"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      aria-label={`Delete ${rep.title}`}
                      onClick={() => deleteReport(rep.id)}
                      className="cursor-pointer p-1.5 text-[var(--color-fg-dim)] transition-colors hover:text-[#ff4500]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {comparedReports.length === 2 && (
            <div className="space-y-5 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
                <div>
                  <p className="lab-mono text-[#ff4500]">SIDE-BY-SIDE CONSUMPTION COMPARISON</p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[var(--color-fg)]">
                    {comparedReports[0].title} vs {comparedReports[1].title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="cursor-pointer border border-[var(--line-strong)] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--color-fg)]"
                >
                  Clear Comparison
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {comparedReports.map((item, idx) => (
                  <div key={item.id} className="border border-[var(--line)] bg-[var(--color-base)] p-4">
                    <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                      {idx === 0 ? 'SERIES A' : 'SERIES B'} &bull; {item.createdAt}
                    </p>
                    <p className="mt-1 font-display text-base font-semibold text-[var(--color-fg)]">
                      {item.title}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-4 font-mono text-xs text-[var(--color-fg-dim)]">
                      <span>Total: {item.scenario.monthlyTotalKwh}</span>
                      <span>Mean: {item.scenario.dailyAverageKwh}</span>
                      <span className="text-[#ff4500]">{item.scenario.statusLabel}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={comparisonSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke={isDark ? 'rgba(238,236,231,0.08)' : 'rgba(20,20,18,0.08)'} vertical={false} />
                    <XAxis dataKey="dayIndex" tick={{ fontSize: 10, fill: isDark ? '#a1a69b' : '#686560' }} />
                    <YAxis tick={{ fontSize: 10, fill: isDark ? '#a1a69b' : '#686560' }} unit=" kWh" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#0b0c0a' : '#141412',
                        border: isDark ? '1px solid rgba(255,255,255,0.16)' : 'none',
                        color: '#f5f3f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line
                      type="monotone"
                      dataKey="reportA"
                      name={comparedReports[0].title}
                      stroke={isDark ? '#eeece7' : '#141412'}
                      strokeWidth={2.2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="reportB"
                      name={comparedReports[1].title}
                      stroke="#ff4500"
                      strokeWidth={2.2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </section>
    </DashboardLayout>
  );
}
