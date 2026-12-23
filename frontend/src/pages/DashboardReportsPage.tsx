import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ArrowUpRight, GitCompare, Pencil, Download, Check, X } from 'lucide-react';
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
import { ConfirmDialog, EmptyState, downloadCsvContent } from '../components/workspace/WorkspaceUi';
import { useWorkspace, type SavedReport } from '../context/workspaceStore';
import { useTheme } from '../context/themeStore';

type FilterType = 'all' | 'caution' | 'normal';
const PAGE_SIZE = 10;

export function DashboardReportsPage() {
  const { reports, meters, updateReport, deleteReport } = useWorkspace();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [filter, setFilter] = useState<FilterType>('all');
  const [meterFilter, setMeterFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SavedReport | null>(null);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparedReports = useMemo(
    () =>
      compareIds
        .map((id) => reports.find((r) => r.id === id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r)),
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

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      const matchesTone = filter === 'all' || r.scenario.statusTone === filter;
      const matchesMeter = !meterFilter || r.meterId === meterFilter;
      const matchesSource = !sourceFilter || (r.analysisSource || 'csv') === sourceFilter;
      const matchesStatus = !statusFilter || (r.status || 'completed') === statusFilter;
      const repDate = r.createdAt.slice(0, 10);
      const matchesStart = !startDate || repDate >= startDate;
      const matchesEnd = !endDate || repDate <= endDate;
      const matchesQuery =
        !query.trim() ||
        r.title.toLowerCase().includes(query.toLowerCase()) ||
        r.sourceName.toLowerCase().includes(query.toLowerCase());
      return (
        matchesTone &&
        matchesMeter &&
        matchesSource &&
        matchesStatus &&
        matchesStart &&
        matchesEnd &&
        matchesQuery
      );
    });
  }, [reports, filter, meterFilter, sourceFilter, statusFilter, startDate, endDate, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const exportReportCsv = (rep: SavedReport) => {
    const rows = rep.scenario.series.map(
      (pt) => `${pt.date},${pt.kwh},${pt.baseline ?? ''},${Boolean(pt.flagged)}`
    );
    const content = [
      `# Report: ${rep.title}`,
      `# Date: ${rep.createdAt}`,
      `# Source: ${rep.sourceName}`,
      `# Assessment: ${rep.scenario.statusLabel}`,
      'date,kwh,baseline,flagged',
      ...rows,
    ].join('\n');
    downloadCsvContent(`damini_report_${rep.id}.csv`, content);
  };

  const meterName = (id?: string | null) =>
    id ? meters.find((m) => m.id === id)?.label ?? 'Unlinked meter' : 'Unlinked';

  return (
    <DashboardLayout
      eyebrow="ELECTRICITY MANAGEMENT / ANALYSIS HISTORY & REPORTS"
      titleLines={[{ text: 'Analysis History' }, { text: '& Saved Reports.', indent: true }]}
      subtitle="Search, filter, rename, compare, export as CSV, or reopen historical AI consumption analyses without rerunning the model."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-6">
          <div className="space-y-4 border border-[var(--line)] bg-[var(--color-surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {(['all', 'caution', 'normal'] as FilterType[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setFilter(tab);
                      setPage(1);
                    }}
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
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search title or CSV..."
                  className="border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                />
                <SquaredButton href="/dashboard/analyze" variant="flame" className="[--button-046-padding:0.7em_1.05em]">
                  <span className="text-xs">New Analysis</span>
                </SquaredButton>
              </div>
            </div>

            <div className="grid gap-3 border-t border-[var(--line)] pt-4 sm:grid-cols-2 lg:grid-cols-5">
              <select
                aria-label="Filter by meter"
                value={meterFilter}
                onChange={(e) => {
                  setMeterFilter(e.target.value);
                  setPage(1);
                }}
                className="border border-[var(--line)] bg-[var(--color-base)] px-3 py-2 text-xs text-[var(--color-fg)]"
              >
                <option value="">All Meters</option>
                {meters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by data source"
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
                className="border border-[var(--line)] bg-[var(--color-base)] px-3 py-2 text-xs text-[var(--color-fg)]"
              >
                <option value="">All Sources</option>
                <option value="csv">CSV Upload</option>
                <option value="auto_fetch">Auto Fetch</option>
                <option value="sample">Sample Profile</option>
              </select>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="border border-[var(--line)] bg-[var(--color-base)] px-3 py-2 text-xs text-[var(--color-fg)]"
              >
                <option value="">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="needs_review">Needs Review</option>
                <option value="reviewed">Reviewed</option>
                <option value="archived">Archived</option>
              </select>

              <input
                type="date"
                aria-label="Start date filter"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="border border-[var(--line)] bg-[var(--color-base)] px-3 py-2 text-xs text-[var(--color-fg)]"
              />

              <input
                type="date"
                aria-label="End date filter"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="border border-[var(--line)] bg-[var(--color-base)] px-3 py-2 text-xs text-[var(--color-fg)]"
              />
            </div>
          </div>

          {paginated.length === 0 ? (
            <EmptyState
              title="No matching analysis reports"
              description="Try clearing your filters or run a new CSV analysis to save your first report."
            />
          ) : (
            <div className="divide-y divide-[var(--line)] border border-[var(--line)] bg-[var(--color-surface)]">
              {paginated.map((rep) => (
                <div key={rep.id} className="grid items-center gap-4 p-5 sm:grid-cols-12 sm:px-7">
                  <div className="sm:col-span-5">
                    {renamingId === rep.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="w-full border border-[#ff4500] bg-[var(--color-base)] px-2.5 py-1 text-sm text-[var(--color-fg)]"
                        />
                        <button
                          type="button"
                          aria-label="Save new report title"
                          onClick={() => {
                            if (renameDraft.trim()) {
                              updateReport(rep.id, { title: renameDraft.trim() });
                            }
                            setRenamingId(null);
                          }}
                          className="cursor-pointer p-1 text-[#15803d]"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel rename"
                          onClick={() => setRenamingId(null)}
                          className="cursor-pointer p-1 text-[var(--color-fg-dim)]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <Link
                        to={`/dashboard/reports/${rep.id}`}
                        className="font-display text-xl font-semibold text-[var(--color-fg)] no-underline hover:text-[#ff4500]"
                      >
                        {rep.title}
                      </Link>
                    )}
                    <p className="lab-mono mt-1 text-[10px] text-[var(--color-fg-dim)]">
                      {rep.sourceName} &bull; {rep.createdAt} &bull; {meterName(rep.meterId)}
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <span
                      className={`lab-mono inline-block border px-2 py-0.5 text-[10px] ${
                        rep.scenario.statusTone === 'caution'
                          ? 'border-[#ff4500] text-[#ff4500]'
                          : 'border-[var(--line-strong)] text-[#15803d]'
                      }`}
                    >
                      {rep.scenario.statusLabel}
                    </span>
                    <span className="lab-mono mt-1 block text-[9px] text-[var(--color-fg-dim)]">
                      {(rep.status || 'completed').replace('_', ' ')}
                      {rep.modelVersion ? ` • ${rep.modelVersion}` : ''}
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

                  <div className="flex flex-wrap items-center justify-end gap-1.5 sm:col-span-3">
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
                    <button
                      type="button"
                      aria-label={`Rename ${rep.title}`}
                      onClick={() => {
                        setRenamingId(rep.id);
                        setRenameDraft(rep.title);
                      }}
                      className="cursor-pointer p-1.5 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Export ${rep.title} CSV`}
                      onClick={() => exportReportCsv(rep)}
                      className="cursor-pointer p-1.5 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <Link
                      to={`/dashboard/reports/${rep.id}`}
                      className="inline-flex items-center gap-1 px-1.5 font-mono text-xs uppercase tracking-[0.1em] text-[var(--color-fg)] no-underline hover:text-[#ff4500]"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      aria-label={`Delete ${rep.title}`}
                      onClick={() => setDeleteTarget(rep)}
                      className="cursor-pointer p-1.5 text-[var(--color-fg-dim)] transition-colors hover:text-[#ff4500]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border border-[var(--line)] bg-[var(--color-surface)] px-5 py-3">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                PAGE {safePage} OF {totalPages} ({filtered.length} REPORTS)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="cursor-pointer border border-[var(--line-strong)] px-3 py-1 font-mono text-xs disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="cursor-pointer border border-[var(--line-strong)] px-3 py-1 font-mono text-xs disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}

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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Saved Report"
        message={`Permanently remove "${deleteTarget?.title}" from your analysis history?`}
        confirmLabel="Delete Report"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteReport(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </DashboardLayout>
  );
}
