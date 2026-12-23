import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowLeft, Download, Printer, Info } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { XaiReportView } from '../components/workspace/XaiReportView';
import { DailyConsumptionCharts } from '../components/workspace/DailyConsumptionCharts';
import { downloadCsvContent } from '../components/workspace/WorkspaceUi';
import { useWorkspace } from '../context/workspaceStore';

export function ReportDetailPage() {
  const { id } = useParams();
  const { reports, intervals, meters, addInterval } = useWorkspace();
  const report = reports.find((r) => r.id === id) ?? reports[0];

  const meter = report?.meterId ? meters.find((m) => m.id === report.meterId) : undefined;

  // Check if any logged context intervals overlap flagged days (informational evidence only)
  const overlappingIntervals = useMemo(() => {
    if (!report) return [];
    const flaggedDates = report.scenario.series.filter((p) => p.flagged).map((p) => p.date);
    if (flaggedDates.length === 0) return [];
    return intervals.filter((ev) =>
      flaggedDates.some((d) => d >= ev.startDate && d <= ev.endDate)
    );
  }, [report, intervals]);

  const handleExportCsv = () => {
    if (!report) return;
    const rows = report.scenario.series.map(
      (pt) => `${pt.date},${pt.kwh},${pt.baseline ?? ''},${Boolean(pt.flagged)}`
    );
    const content = [
      `# Report: ${report.title}`,
      `# Created: ${report.createdAt}`,
      `# Source: ${report.sourceName}`,
      `# Assessment: ${report.scenario.statusLabel}`,
      'date,kwh,baseline,flagged',
      ...rows,
    ].join('\n');
    downloadCsvContent(`damini_report_${report.id}.csv`, content);
  };

  return (
    <DashboardLayout
      eyebrow="ELECTRICITY MANAGEMENT / REPORT DETAIL"
      titleLines={[
        { text: report ? report.title : 'Report' },
        { text: 'XAI Breakdown.', indent: true },
      ]}
      subtitle="Full consumption timeline, SHAP TreeExplainer attribution drivers, context overlap check, and printer-friendly verification guidance."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <SquaredButton
              href="/dashboard/reports"
              variant="outline"
              className="[--button-046-padding:0.65em_1em]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Reports</span>
            </SquaredButton>

            {report && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--line-strong)] bg-[var(--color-surface)] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-[#ff4500]"
                >
                  <Download className="h-4 w-4" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--line-strong)] bg-[var(--color-fg)] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-base)] hover:border-[#ff4500] hover:bg-[#ff4500] hover:text-white"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print / Save PDF</span>
                </button>
              </div>
            )}
          </div>

          {report ? (
            <div className="space-y-8">
              {meter && (
                <div className="border border-[var(--line)] bg-[var(--color-surface)] px-5 py-3 text-xs text-[var(--color-fg)]">
                  <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">LINKED METER:</span>{' '}
                  <strong>{meter.label}</strong> ({meter.utility}
                  {meter.meterNumber ? ` • ${meter.meterNumber}` : ''})
                </div>
              )}

              {overlappingIntervals.length > 0 && (
                <div className="flex items-start gap-3 border border-[#ff4500] bg-[#ff4500]/10 p-4 text-sm text-[var(--color-fg)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#ff4500]" />
                  <div>
                    <p className="font-semibold">
                      Recorded household context overlaps with flagged consumption days
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                      These logged events provide legitimate alternative context — they do not
                      automatically erase or override the statistical screening output:
                    </p>
                    <ul className="mt-2 space-y-1 text-xs">
                      {overlappingIntervals.map((ev) => (
                        <li key={ev.id}>
                          &bull; <strong className="uppercase">{ev.type.replace('_', ' ')}</strong>:{' '}
                          {ev.startDate} to {ev.endDate} — {ev.note}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <XaiReportView
                title={report.title}
                sourceName={report.sourceName}
                scenario={report.scenario}
              />
              <DailyConsumptionCharts
                title={report.title}
                series={report.scenario.series}
                intervals={intervals}
                onLogContextWindow={(startDate, endDate, type) =>
                  addInterval({
                    type,
                    startDate,
                    endDate,
                    note: `Marked from report ${report.title}`,
                    meterId: report.meterId ?? null,
                  })
                }
              />
            </div>
          ) : (
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-8 text-sm">
              Report not found.
            </div>
          )}
        </div>
      </section>
    </DashboardLayout>
  );
}
