import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  Download,
  FileBarChart2,
  Gauge,
  Printer,
  Save,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { EmptyState } from '../components/workspace/WorkspaceUi';
import { useWorkspace, type ContextInterval, type SavedReport } from '../context/workspaceStore';
import { BANGLADESH_UTILITIES } from '../data/landingData';

interface VerificationDraft {
  checkedSteps: Record<string, boolean>;
  prevLcd: string;
  currLcd: string;
  observedKwh: string;
  billedKwh: string;
  notes: string;
}

const STORAGE_PREFIX = 'damini_verification_v1_';

const CORE_SAFETY_CHECKS = [
  {
    id: 'seal-intact',
    title: 'Physical meter seal confirmed intact (no tampering or opening)',
    detail:
      'Observed the visible LCD register from outside only without breaking, opening, or modifying any utility seal.',
  },
  {
    id: 'standby-breaker',
    title: 'Safe main-breaker standby observation completed',
    detail:
      'Temporarily switched off the household main breaker to verify the meter pulse/indicator stops advancing. Consult a licensed electrician for internal wiring faults.',
  },
];

function loadDraft(reportId: string): VerificationDraft {
  if (typeof window === 'undefined') {
    return {
      checkedSteps: {},
      prevLcd: '',
      currLcd: '',
      observedKwh: '',
      billedKwh: '',
      notes: '',
    };
  }
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${reportId}`);
    if (!raw) {
      return {
        checkedSteps: {},
        prevLcd: '',
        currLcd: '',
        observedKwh: '',
        billedKwh: '',
        notes: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<VerificationDraft>;
    return {
      checkedSteps: parsed.checkedSteps ?? {},
      prevLcd: parsed.prevLcd ?? '',
      currLcd: parsed.currLcd ?? '',
      observedKwh: parsed.observedKwh ?? '',
      billedKwh: parsed.billedKwh ?? '',
      notes: parsed.notes ?? '',
    };
  } catch {
    return {
      checkedSteps: {},
      prevLcd: '',
      currLcd: '',
      observedKwh: '',
      billedKwh: '',
      notes: '',
    };
  }
}

function findRelevantIntervals(
  report: SavedReport,
  intervals: ContextInterval[]
): { directOverlaps: ContextInterval[]; meterRelated: ContextInterval[] } {
  const isoDates = report.scenario.series
    .map((pt) => pt.date)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();

  const reportStart = isoDates[0] ?? null;
  const reportEnd = isoDates[isoDates.length - 1] ?? null;

  const directOverlaps: ContextInterval[] = [];
  const meterRelated: ContextInterval[] = [];

  for (const item of intervals) {
    const meterMatches = !item.meterId || !report.meterId || item.meterId === report.meterId;
    if (!meterMatches) continue;

    if (reportStart && reportEnd) {
      const overlaps = item.startDate <= reportEnd && item.endDate >= reportStart;
      if (overlaps) {
        directOverlaps.push(item);
        continue;
      }
    }
    meterRelated.push(item);
  }

  return { directOverlaps, meterRelated };
}

function formatStatusLabel(status?: SavedReport['status']): string {
  switch (status) {
    case 'reviewed':
      return 'Reviewed';
    case 'needs_review':
      return 'Needs Review';
    case 'archived':
      return 'Archived';
    default:
      return 'Completed';
  }
}

export function DashboardVerificationPage() {
  const { reports, meters, intervals, user, updateReport, pushToast } = useWorkspace();

  const sortedReports = useMemo(() => {
    return [...reports].sort((a, b) => {
      const aPriority = a.status === 'needs_review' || a.scenario.statusTone === 'caution' ? 0 : 1;
      const bPriority = b.status === 'needs_review' || b.scenario.statusTone === 'caution' ? 0 : 1;
      if (aPriority !== bPriority) return aPriority - bPriority;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [reports]);

  const [selectedReportId, setSelectedReportId] = useState<string>(sortedReports[0]?.id ?? '');

  const selectedReport = useMemo(
    () => sortedReports.find((r) => r.id === selectedReportId) ?? sortedReports[0] ?? null,
    [sortedReports, selectedReportId]
  );

  const [draft, setDraft] = useState<VerificationDraft>(() =>
    selectedReport ? loadDraft(selectedReport.id) : loadDraft('')
  );
  const [selectedOutcome, setSelectedOutcome] = useState<NonNullable<SavedReport['status']>>(
    selectedReport?.status === 'needs_review' ? 'reviewed' : selectedReport?.status ?? 'reviewed'
  );

  const handleSelectReport = (nextId: string) => {
    setSelectedReportId(nextId);
    const nextReport = sortedReports.find((r) => r.id === nextId) ?? null;
    setDraft(nextReport ? loadDraft(nextReport.id) : loadDraft(''));
    setSelectedOutcome(
      nextReport?.status === 'needs_review' ? 'reviewed' : nextReport?.status ?? 'reviewed'
    );
  };

  const persistDraft = (next: VerificationDraft) => {
    setDraft(next);
    if (selectedReport && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(`${STORAGE_PREFIX}${selectedReport.id}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
    }
  };

  const linkedMeter = useMemo(() => {
    if (!selectedReport) return null;
    if (selectedReport.meterId) {
      return meters.find((m) => m.id === selectedReport.meterId) ?? null;
    }
    return meters.find((m) => m.isPrimary) ?? meters[0] ?? null;
  }, [selectedReport, meters]);

  const { directOverlaps, meterRelated } = useMemo(() => {
    if (!selectedReport) return { directOverlaps: [], meterRelated: [] };
    return findRelevantIntervals(selectedReport, intervals);
  }, [selectedReport, intervals]);

  const lcdAnalysis = useMemo(() => {
    const prev = Number(draft.prevLcd);
    const curr = Number(draft.currLcd);
    const directObs = Number(draft.observedKwh);
    const billed = Number(draft.billedKwh);

    const hasLcdPair =
      draft.prevLcd.trim() !== '' &&
      draft.currLcd.trim() !== '' &&
      Number.isFinite(prev) &&
      Number.isFinite(curr) &&
      curr >= prev;

    const observed = hasLcdPair
      ? curr - prev
      : draft.observedKwh.trim() !== '' && Number.isFinite(directObs) && directObs >= 0
      ? directObs
      : null;

    if (observed === null || draft.billedKwh.trim() === '' || !Number.isFinite(billed) || billed < 0) {
      return null;
    }

    const diffKwh = billed - observed;
    const absDiff = Math.abs(diffKwh);
    const denom = Math.max(observed, billed, 1);
    const pctVariance = (absDiff / denom) * 100;

    let level: 'aligned' | 'moderate' | 'significant' = 'aligned';
    let guidance =
      'Meter LCD reading aligns closely with billed units (within normal rounding or reading-date offset).';
    if (pctVariance > 15) {
      level = 'significant';
      guidance =
        'Significant discrepancy between physical LCD reading and billed units. Include this calculation when requesting an official utility inspection.';
    } else if (pctVariance > 5) {
      level = 'moderate';
      guidance =
        'Moderate difference detected. Confirm the utility billing cutoff dates and delayed telemetry sync before escalating.';
    }

    return {
      observed: Number(observed.toFixed(2)),
      billed: Number(billed.toFixed(2)),
      diffKwh: Number(diffKwh.toFixed(2)),
      pctVariance: Number(pctVariance.toFixed(1)),
      level,
      guidance,
    };
  }, [draft.prevLcd, draft.currLcd, draft.observedKwh, draft.billedKwh]);

  const verificationItems = useMemo(() => {
    if (!selectedReport) return CORE_SAFETY_CHECKS;
    const reportSpecific = selectedReport.scenario.verificationSteps.map((step, idx) => ({
      id: `report-step-${idx}`,
      title: `Report Check 0${idx + 1}`,
      detail: step,
    }));
    return [...reportSpecific, ...CORE_SAFETY_CHECKS];
  }, [selectedReport]);

  const completedCount = verificationItems.filter((item) => Boolean(draft.checkedSteps[item.id])).length;

  const toggleStep = (id: string) => {
    persistDraft({
      ...draft,
      checkedSteps: {
        ...draft.checkedSteps,
        [id]: !draft.checkedSteps[id],
      },
    });
  };

  const handleSaveVerification = () => {
    if (!selectedReport) return;
    updateReport(selectedReport.id, {
      title: selectedReport.title,
      status: selectedOutcome,
      meterId: selectedReport.meterId ?? linkedMeter?.id ?? null,
    });
    pushToast(
      'success',
      `Verification saved — "${selectedReport.title}" marked as ${formatStatusLabel(selectedOutcome)}.`
    );
  };

  const buildPacketText = () => {
    if (!selectedReport) return '';
    const lines: string[] = [
      'DAMINI — UTILITY INSPECTION & VERIFICATION PACKET',
      '==================================================',
      `Generated: ${new Date().toISOString()}`,
      `Account Holder: ${user?.name || 'Household Consumer'}`,
      `Utility Provider: ${linkedMeter?.utility || user?.utility || 'Unspecified'}`,
      `Meter Label / Number: ${linkedMeter?.label || 'Primary Meter'} (${linkedMeter?.meterNumber || user?.meterNumber || 'N/A'})`,
      '',
      '1. FLAGGED ANALYSIS REPORT',
      `Title: ${selectedReport.title}`,
      `Report Date: ${selectedReport.createdAt}`,
      `Current Review Status: ${formatStatusLabel(selectedOutcome)}`,
      `Assessment: ${selectedReport.scenario.statusLabel}`,
      `Flagged Window: ${selectedReport.scenario.flaggedWindow}`,
      `Summary: ${selectedReport.scenario.summary}`,
      '',
      '2. TOP XAI DRIVERS (SHAP / BASELINE)',
      ...selectedReport.scenario.factors.map(
        (f, i) => `  ${i + 1}. ${f.label} (${f.direction === 'up' ? 'increases review priority' : 'reduces risk'}) — ${f.detail}`
      ),
      '',
      '3. AUTOMATIC CONTEXT CALENDAR CROSS-CHECK',
      ...(directOverlaps.length > 0
        ? directOverlaps.map(
            (i) => `  - [OVERLAP] ${i.type.toUpperCase()}: ${i.startDate} to ${i.endDate} — ${i.note || 'No note'}`
          )
        : ['  - No directly overlapping vacation or outage interval logged for this date window.']),
      '',
      '4. SAFE PHYSICAL METER LCD vs. UTILITY BILL CHECK',
      ...(lcdAnalysis
        ? [
            `  - Observed Meter Usage: ${lcdAnalysis.observed} kWh`,
            `  - Utility Billed Usage: ${lcdAnalysis.billed} kWh`,
            `  - Variance: ${lcdAnalysis.diffKwh >= 0 ? '+' : ''}${lcdAnalysis.diffKwh} kWh (${lcdAnalysis.pctVariance}%)`,
            `  - Assessment: ${lcdAnalysis.guidance}`,
          ]
        : ['  - Not entered yet.']),
      '',
      '5. VERIFICATION STEPS COMPLETED',
      ...verificationItems.map(
        (step) => `  [${draft.checkedSteps[step.id] ? 'x' : ' '}] ${step.title}: ${step.detail}`
      ),
      '',
      '6. CONSUMER VERIFICATION NOTES',
      draft.notes.trim() || '  (No additional notes recorded.)',
      '',
      'RESPONSIBLE AI & LEGAL DISCLAIMER',
      'Damini flags statistical consumption anomalies as a screening aid only. It never establishes legal, physical, or forensic proof of electricity theft. Do not break any official meter seal; request an authorized utility inspection for physical testing.',
    ];
    return lines.join('\n');
  };

  const handleDownloadPacket = () => {
    if (!selectedReport) return;
    const text = buildPacketText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `damini-verification-packet-${selectedReport.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast('info', 'Utility inspection verification packet downloaded.');
  };

  const handlePrintPacket = () => {
    window.print();
  };

  return (
    <DashboardLayout
      eyebrow="WORKSPACE / REPORT VERIFICATION & DISPUTE PACKET"
      titleLines={[{ text: 'Safe Consumer' }, { text: 'Verification.', indent: true }]}
      subtitle="Cross-check flagged reports against logged outages, compare your physical meter LCD against billed kWh without breaking seals, persist review status, and export a utility inspection packet."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-8">
          {!selectedReport ? (
            <EmptyState
              title="No saved reports to verify yet"
              description="Run a 12-month bill or daily consumption analysis first, then return here to cross-check context dates, verify meter LCD readings, and generate an official utility inspection packet."
              action={
                <SquaredButton href="/dashboard/analyze" variant="flame">
                  <span>Run an Analysis</span>
                </SquaredButton>
              }
            />
          ) : (
            <>
              {/* Report Picker + Status Strip */}
              <div className="grid gap-6 border border-[var(--line)] bg-[var(--color-surface)] p-6 lg:grid-cols-12 lg:items-end">
                <div className="lg:col-span-6">
                  <label
                    htmlFor="verify-report-select"
                    className="lab-mono mb-2 block text-[var(--color-fg-dim)]"
                  >
                    SELECT SAVED ANALYSIS REPORT TO VERIFY
                  </label>
                  <select
                    id="verify-report-select"
                    aria-label="Select saved analysis report to verify"
                    value={selectedReport.id}
                    onChange={(e) => handleSelectReport(e.target.value)}
                    className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-4 py-3 text-sm font-medium text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                  >
                    {sortedReports.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} — {r.scenario.statusLabel} ({formatStatusLabel(r.status)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-6">
                  <div className="border border-[var(--line)] bg-[var(--color-base)] p-3.5">
                    <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">REPORT STATUS</p>
                    <p className="mt-1 font-display text-sm font-bold text-[var(--color-fg)]">
                      {formatStatusLabel(selectedReport.status)}
                    </p>
                  </div>
                  <div className="border border-[var(--line)] bg-[var(--color-base)] p-3.5">
                    <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">LINKED METER</p>
                    <p className="mt-1 truncate font-display text-sm font-bold text-[var(--color-fg)]">
                      {linkedMeter ? `${linkedMeter.utility} · ${linkedMeter.label}` : 'Unassigned'}
                    </p>
                  </div>
                  <div className="col-span-2 border border-[var(--line)] bg-[var(--color-base)] p-3.5 sm:col-span-1">
                    <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">CHECKS DONE</p>
                    <p className="mt-1 font-display text-sm font-bold text-[#ff4500]">
                      {completedCount} / {verificationItems.length}
                    </p>
                  </div>
                </div>
              </div>

              {/* Main 2-column Workflow */}
              <div className="grid gap-8 lg:grid-cols-12">
                {/* Left Column: Auto Cross-Check + LCD Discrepancy + Report-Specific Checks */}
                <div className="space-y-8 lg:col-span-7">
                  {/* Step 1: Automatic Context Calendar Cross-Check */}
                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
                      <div className="flex items-center gap-2.5">
                        <CalendarRange className="h-4 w-4 text-[#ff4500]" />
                        <span className="lab-mono text-[var(--color-fg)]">
                          01 / AUTOMATIC CONTEXT CALENDAR CROSS-CHECK
                        </span>
                      </div>
                      <Link
                        to="/dashboard/calendar"
                        className="font-mono text-xs uppercase tracking-[0.08em] text-[#ff4500] underline-offset-4 hover:underline"
                      >
                        Manage Calendar →
                      </Link>
                    </div>

                    <p className="mt-3 text-sm text-[var(--color-fg-dim)]">
                      Flagged Window:{' '}
                      <strong className="text-[var(--color-fg)]">
                        {selectedReport.scenario.flaggedWindow}
                      </strong>
                    </p>

                    {directOverlaps.length > 0 ? (
                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            {directOverlaps.length} logged vacation/outage interval(s) directly overlap this report period.
                          </span>
                        </div>
                        {directOverlaps.map((item) => (
                          <div
                            key={item.id}
                            className="border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="lab-mono text-xs uppercase text-emerald-700 dark:text-emerald-400">
                                {item.type.replace('_', ' ')}
                              </span>
                              <span className="font-mono text-xs text-[var(--color-fg-dim)]">
                                {item.startDate} → {item.endDate}
                              </span>
                            </div>
                            {item.note && (
                              <p className="mt-1 text-xs text-[var(--color-fg-dim)]">{item.note}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-4 border border-amber-500/35 bg-amber-500/5 p-4 text-sm">
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <div>
                            <p className="font-semibold text-[var(--color-fg)]">
                              No overlapping vacation or outage interval logged
                            </p>
                            <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                              If your household was away or experienced load shedding during{' '}
                              {selectedReport.scenario.flaggedWindow}, record it in the Context Calendar so future re-checks account for it.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {meterRelated.length > 0 && (
                      <p className="mt-3 font-mono text-[11px] text-[var(--color-fg-dim)]">
                        + {meterRelated.length} other non-overlapping context event(s) on file for this household.
                      </p>
                    )}
                  </div>

                  {/* Step 2: Physical Meter LCD vs. Utility Bill Discrepancy Calculator */}
                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
                    <div className="flex items-center gap-2.5 border-b border-[var(--line)] pb-4">
                      <Gauge className="h-4 w-4 text-[#ff4500]" />
                      <span className="lab-mono text-[var(--color-fg)]">
                        02 / SAFE METER LCD VS. BILLED KWH CHECK
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-[var(--color-fg-dim)]">
                      Enter your visible meter LCD register (or direct period kWh) alongside the units billed on your utility statement to calculate any discrepancy before contacting your utility.
                    </p>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="lcd-prev"
                          className="lab-mono mb-1.5 block text-[10px] text-[var(--color-fg-dim)]"
                        >
                          PREVIOUS LCD REGISTER (KWH, OPTIONAL)
                        </label>
                        <input
                          id="lcd-prev"
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 14200"
                          value={draft.prevLcd}
                          onChange={(e) => persistDraft({ ...draft, prevLcd: e.target.value })}
                          className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="lcd-curr"
                          className="lab-mono mb-1.5 block text-[10px] text-[var(--color-fg-dim)]"
                        >
                          CURRENT LCD REGISTER (KWH, OPTIONAL)
                        </label>
                        <input
                          id="lcd-curr"
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 14380"
                          value={draft.currLcd}
                          onChange={(e) => persistDraft({ ...draft, currLcd: e.target.value })}
                          className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="lcd-observed"
                          className="lab-mono mb-1.5 block text-[10px] text-[var(--color-fg-dim)]"
                        >
                          OR DIRECT OBSERVED USAGE (KWH)
                        </label>
                        <input
                          id="lcd-observed"
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 180"
                          value={draft.observedKwh}
                          onChange={(e) => persistDraft({ ...draft, observedKwh: e.target.value })}
                          className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="lcd-billed"
                          className="lab-mono mb-1.5 block text-[10px] text-[var(--color-fg-dim)]"
                        >
                          UTILITY BILLED USAGE (KWH)
                        </label>
                        <input
                          id="lcd-billed"
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 245"
                          value={draft.billedKwh}
                          onChange={(e) => persistDraft({ ...draft, billedKwh: e.target.value })}
                          className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                        />
                      </div>
                    </div>

                    {lcdAnalysis && (
                      <div
                        data-testid="lcd-discrepancy-result"
                        className={`mt-5 border p-4 ${
                          lcdAnalysis.level === 'significant'
                            ? 'border-[#ff4500]/50 bg-[#ff4500]/10'
                            : lcdAnalysis.level === 'moderate'
                            ? 'border-amber-500/40 bg-amber-500/10'
                            : 'border-emerald-500/40 bg-emerald-500/10'
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="lab-mono text-xs text-[var(--color-fg)]">
                            CALCULATED BILL VS. LCD VARIANCE
                          </span>
                          <span className="font-mono text-sm font-bold text-[var(--color-fg)]">
                            {lcdAnalysis.diffKwh >= 0 ? '+' : ''}
                            {lcdAnalysis.diffKwh} kWh ({lcdAnalysis.pctVariance}%)
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[var(--color-fg-dim)]">
                          Observed: <strong>{lcdAnalysis.observed} kWh</strong> · Billed:{' '}
                          <strong>{lcdAnalysis.billed} kWh</strong>
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--color-fg)]">
                          {lcdAnalysis.guidance}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Step 3: Report-Specific Verification Steps */}
                  <div className="border border-[var(--line)] bg-[var(--color-surface)]">
                    <div className="border-b border-[var(--line)] px-6 py-4">
                      <span className="lab-mono text-[var(--color-fg)]">
                        03 / REPORT-SPECIFIC VERIFICATION STEPS
                      </span>
                    </div>
                    <div className="divide-y divide-[var(--line)]">
                      {verificationItems.map((step) => {
                        const isDone = Boolean(draft.checkedSteps[step.id]);
                        return (
                          <button
                            key={step.id}
                            type="button"
                            onClick={() => toggleStep(step.id)}
                            className="flex w-full cursor-pointer items-start gap-4 p-5 text-left transition-colors hover:bg-[var(--color-raise)]"
                          >
                            {isDone ? (
                              <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-[#ff4500]" />
                            ) : (
                              <Square className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-fg-dim)]" />
                            )}
                            <div>
                              <p
                                className={`font-display text-base font-semibold ${
                                  isDone ? 'line-through opacity-60' : 'text-[var(--color-fg)]'
                                }`}
                              >
                                {step.title}
                              </p>
                              <p className="mt-1 text-sm leading-relaxed text-[var(--color-fg-dim)]">
                                {step.detail}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Column: Persist Outcome + Export Packet + Safety Guardrail */}
                <div className="space-y-6 lg:col-span-5">
                  {/* Persist Review Decision to Report */}
                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
                    <div className="flex items-center gap-2.5 border-b border-[var(--line)] pb-4">
                      <FileBarChart2 className="h-4 w-4 text-[#ff4500]" />
                      <span className="lab-mono text-[var(--color-fg)]">
                        04 / SAVE OUTCOME &amp; EXPORT PACKET
                      </span>
                    </div>

                    <div className="mt-4 space-y-4">
                      <div>
                        <label
                          htmlFor="verification-notes"
                          className="lab-mono mb-1.5 block text-[10px] text-[var(--color-fg-dim)]"
                        >
                          VERIFICATION NOTES (INCLUDED IN UTILITY PACKET)
                        </label>
                        <textarea
                          id="verification-notes"
                          rows={4}
                          placeholder="e.g., Meter seal intact, breaker test normal, requested DESCO field check..."
                          value={draft.notes}
                          onChange={(e) => persistDraft({ ...draft, notes: e.target.value })}
                          className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] p-3 text-sm text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="verification-outcome"
                          className="lab-mono mb-1.5 block text-[10px] text-[var(--color-fg-dim)]"
                        >
                          PERSISTED REPORT STATUS
                        </label>
                        <select
                          id="verification-outcome"
                          aria-label="Persisted report status"
                          value={selectedOutcome}
                          onChange={(e) =>
                            setSelectedOutcome(e.target.value as NonNullable<SavedReport['status']>)
                          }
                          className="w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2.5 text-sm text-[var(--color-fg)] focus:border-[#ff4500] focus:outline-none"
                        >
                          <option value="reviewed">Reviewed — Checked &amp; Documented</option>
                          <option value="needs_review">Needs Review — Escalate to Utility</option>
                          <option value="archived">Archived — Resolved</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={handleSaveVerification}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 border border-[#ff4500] bg-[#ff4500] px-4 py-3 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-white transition-opacity hover:opacity-90"
                      >
                        <Save className="h-4 w-4" />
                        <span>Save Verification Status to Report</span>
                      </button>

                      <div className="grid gap-3 pt-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={handleDownloadPacket}
                          className="inline-flex cursor-pointer items-center justify-center gap-2 border border-[var(--line-strong)] bg-[var(--color-base)] px-4 py-2.5 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-[#ff4500]"
                        >
                          <Download className="h-4 w-4" />
                          <span>Download Packet</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePrintPacket}
                          className="inline-flex cursor-pointer items-center justify-center gap-2 border border-[var(--line-strong)] bg-[var(--color-base)] px-4 py-2.5 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-[#ff4500]"
                        >
                          <Printer className="h-4 w-4" />
                          <span>Print Summary</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Safety & Legal Guardrail */}
                  <div className="border border-[var(--line)] bg-[#0c0c0b] p-6 text-[#eeece7]">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-[#ff4500]" />
                      <p className="lab-mono text-[#ff4500]">SAFETY &amp; LEGAL GUARDRAIL</p>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#9a9791]">
                      Never break, open, or modify a utility meter seal or climb external distribution
                      poles. Damini provides statistical screening signals—not legal or forensic proof.
                      Bring your exported packet to an authorized utility office for physical testing.
                    </p>
                  </div>

                  {/* Local Utility Reference */}
                  <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
                    <p className="lab-mono mb-4 text-[var(--color-fg-dim)]">
                      LOCAL UTILITY REFERENCE (NO AFFILIATION)
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {BANGLADESH_UTILITIES.map((u) => (
                        <div
                          key={u.abbr}
                          className={`border p-3 ${
                            linkedMeter?.utility === u.abbr
                              ? 'border-[#ff4500] bg-[#ff4500]/5'
                              : 'border-[var(--line)] bg-[var(--color-base)]'
                          }`}
                        >
                          <p className="font-display text-base font-bold text-[var(--color-fg)]">
                            {u.abbr}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--color-fg-dim)]">{u.name}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </DashboardLayout>
  );
}
