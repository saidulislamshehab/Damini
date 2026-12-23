import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Star, CalendarRange, FileBarChart2 } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { EmptyState } from '../components/workspace/WorkspaceUi';
import { useWorkspace } from '../context/workspaceStore';

export function MeterDetailPage() {
  const { id } = useParams();
  const { meters, reports, intervals, setPrimaryMeter } = useWorkspace();
  const meter = meters.find((m) => m.id === id);

  if (!meter) {
    return (
      <DashboardLayout
        eyebrow="ELECTRICITY MANAGEMENT / METER DETAILS"
        titleLines={[{ text: 'Meter Not' }, { text: 'Found.', indent: true }]}
        subtitle="The requested household meter could not be located in your workspace."
      >
        <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-[1440px]">
            <EmptyState
              title="Meter not found"
              description="It may have been removed or belongs to another account."
              action={
                <SquaredButton href="/dashboard/meters" variant="flame">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to My Meters</span>
                </SquaredButton>
              }
            />
          </div>
        </section>
      </DashboardLayout>
    );
  }

  const meterReports = reports.filter((r) => r.meterId === meter.id);
  const meterIntervals = intervals.filter((i) => !i.meterId || i.meterId === meter.id);

  return (
    <DashboardLayout
      eyebrow={`ELECTRICITY MANAGEMENT / ${meter.utility}`}
      titleLines={[{ text: meter.label }]}
      subtitle="Review meter configuration, associated analysis history, saved reports, and overlapping vacation or outage context."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SquaredButton
              href="/dashboard/meters"
              variant="outline"
              className="[--button-046-padding:0.65em_1em]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to My Meters</span>
            </SquaredButton>

            <div className="flex flex-wrap gap-2">
              {!meter.isPrimary && (
                <button
                  type="button"
                  onClick={() => setPrimaryMeter(meter.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--line-strong)] bg-[var(--color-surface)] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-[#ff4500]"
                >
                  <Star className="h-3.5 w-3.5" />
                  <span>Set as Primary</span>
                </button>
              )}
              <SquaredButton href="/dashboard/analyze" variant="flame">
                <span>Run New Analysis</span>
              </SquaredButton>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">UTILITY PROVIDER</span>
              <p className="mt-2 font-display text-2xl font-bold text-[var(--color-fg)]">{meter.utility}</p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">METER IDENTIFIER</span>
              <p className="mt-2 font-mono text-base font-semibold text-[var(--color-fg)]">
                {meter.meterNumber || 'Not specified'}
              </p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">METER TYPE</span>
              <p className="mt-2 font-display text-xl font-semibold text-[var(--color-fg)]">{meter.meterType}</p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5">
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">STATUS</span>
              <p className="mt-2 font-mono text-sm font-semibold text-[#ff4500]">
                {meter.isPrimary ? 'PRIMARY METER' : 'SECONDARY METER'}
              </p>
            </div>
          </div>

          <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
            <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">MAJOR APPLIANCES &amp; NOTES</p>
            <p className="mt-2 text-sm text-[var(--color-fg)]">
              {meter.appliances || 'No appliances listed yet.'}
            </p>
            {meter.createdAt && (
              <p className="lab-mono mt-3 text-[10px] text-[var(--color-fg-dim)]">
                REGISTERED: {meter.createdAt.slice(0, 10)}
              </p>
            )}
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <div className="flex items-center gap-2 border-b border-[var(--line)] pb-4">
                <FileBarChart2 className="h-4 w-4 text-[#ff4500]" />
                <span className="lab-mono text-[var(--color-fg-dim)]">
                  ASSOCIATED REPORTS ({meterReports.length})
                </span>
              </div>

              {meterReports.length === 0 ? (
                <p className="py-8 text-sm text-[var(--color-fg-dim)]">
                  No saved reports linked to this meter yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {meterReports.map((rep) => (
                    <Link
                      key={rep.id}
                      to={`/dashboard/reports/${rep.id}`}
                      className="group flex items-center justify-between gap-4 py-4 no-underline"
                    >
                      <div>
                        <p className="font-display text-base font-semibold text-[var(--color-fg)] group-hover:text-[#ff4500]">
                          {rep.title}
                        </p>
                        <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                          {rep.createdAt} &bull; {rep.scenario.statusLabel}
                        </p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-[var(--color-fg-dim)] group-hover:text-[#ff4500]" />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <div className="flex items-center gap-2 border-b border-[var(--line)] pb-4">
                <CalendarRange className="h-4 w-4 text-[#ff4500]" />
                <span className="lab-mono text-[var(--color-fg-dim)]">
                  RELEVANT CONTEXT INTERVALS ({meterIntervals.length})
                </span>
              </div>

              {meterIntervals.length === 0 ? (
                <p className="py-8 text-sm text-[var(--color-fg-dim)]">
                  No vacation or outage intervals recorded for this meter.
                </p>
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {meterIntervals.map((item) => (
                    <div key={item.id} className="py-4">
                      <span className="lab-mono bg-[var(--color-fg)] px-2 py-0.5 text-[10px] text-[var(--color-base)]">
                        {item.type.replace('_', ' ')}
                      </span>
                      <p className="mt-1.5 font-display text-base font-semibold text-[var(--color-fg)]">
                        {item.startDate} &rarr; {item.endDate}
                      </p>
                      <p className="text-xs text-[var(--color-fg-dim)]">{item.note}</p>
                    </div>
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
