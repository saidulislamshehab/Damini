import { useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { XaiReportView } from '../components/workspace/XaiReportView';
import { DailyConsumptionCharts } from '../components/workspace/DailyConsumptionCharts';
import { useWorkspace } from '../context/workspaceStore';

export function ReportDetailPage() {
  const { id } = useParams();
  const { reports, intervals, addInterval } = useWorkspace();
  const report = reports.find((r) => r.id === id) ?? reports[0];

  return (
    <DashboardLayout
      eyebrow="WORKSPACE / REPORT DETAIL"
      titleLines={[
        { text: report ? report.title : 'Report' },
        { text: 'XAI Breakdown.', indent: true },
      ]}
      subtitle="Full consumption timeline, SHAP TreeExplainer attribution drivers, every-day charts, and printable verification guidance."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-6">
          <div>
            <SquaredButton
              href="/dashboard/reports"
              variant="outline"
              className="[--button-046-padding:0.65em_1em]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Reports</span>
            </SquaredButton>
          </div>

          {report ? (
            <div className="space-y-8">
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
