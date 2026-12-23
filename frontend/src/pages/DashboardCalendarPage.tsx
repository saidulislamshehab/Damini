import { useMemo, useState, type FormEvent } from 'react';
import { Trash2, Plus, Pencil, CalendarDays } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { ConfirmDialog, EmptyState } from '../components/workspace/WorkspaceUi';
import {
  useWorkspace,
  type ContextInterval,
  type ContextIntervalType,
} from '../context/workspaceStore';

const EVENT_TYPE_OPTIONS: Array<{ value: ContextIntervalType; label: string }> = [
  { value: 'vacation', label: 'Vacation' },
  { value: 'temporary_absence', label: 'Temporary Absence' },
  { value: 'load_shedding', label: 'Load Shedding' },
  { value: 'outage', label: 'Power Outage' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'other', label: 'Other Household Event' },
];

export function DashboardCalendarPage() {
  const { intervals, meters, addInterval, updateInterval, removeInterval } = useWorkspace();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<ContextIntervalType>('vacation');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [note, setNote] = useState('');
  const [meterId, setMeterId] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContextInterval | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setType('vacation');
    setStartDate('');
    setEndDate('');
    setNote('');
    setMeterId('');
    setFormError(null);
  };

  const startEdit = (item: ContextInterval) => {
    setEditingId(item.id);
    setType(item.type);
    setStartDate(item.startDate);
    setEndDate(item.endDate);
    setNote(item.note);
    setMeterId(item.meterId ?? '');
    setFormError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      setFormError('Start date and end date are required.');
      return;
    }
    if (endDate < startDate) {
      setFormError('End date must be on or after start date.');
      return;
    }
    setFormError(null);
    const payload = {
      type,
      startDate,
      endDate,
      note: note.trim() || `${type.replace('_', ' ')} event`,
      meterId: meterId || null,
    };
    if (editingId) {
      updateInterval(editingId, payload);
    } else {
      addInterval(payload);
    }
    resetForm();
  };

  // Visual month summary grid for current/latest interval month
  const activeMonth = useMemo(() => {
    const first = intervals[0]?.startDate || new Date().toISOString().slice(0, 10);
    const [y, m] = first.split('-').map(Number);
    const year = y || new Date().getFullYear();
    const monthIndex = (m || new Date().getMonth() + 1) - 1;
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const label = new Date(year, monthIndex, 1).toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const dateStr = `${monthPrefix}-${String(i + 1).padStart(2, '0')}`;
      const matched = intervals.find((ev) => dateStr >= ev.startDate && dateStr <= ev.endDate);
      return { day: i + 1, dateStr, matched };
    });

    return { label, days };
  }, [intervals]);

  const meterLabel = (id?: string | null) =>
    id ? meters.find((m) => m.id === id)?.label ?? 'Deleted meter' : 'All Household Meters';

  return (
    <DashboardLayout
      eyebrow="HOUSEHOLD CONTEXT / VACATIONS & OUTAGES"
      titleLines={[{ text: 'Household' }, { text: 'Context Calendar.', indent: true }]}
      subtitle="Record vacations, absences, load shedding, outages, and maintenance. Events provide context for AI screening and never erase suspicious intervals automatically."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-8">
          <div className="border border-[var(--line)] bg-[var(--color-surface)] p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#ff4500]" />
                <span className="lab-mono text-[var(--color-fg-dim)]">
                  CALENDAR VIEW — {activeMonth.label.toUpperCase()}
                </span>
              </div>
              <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                SHADED DAYS = LOGGED CONTEXT
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10 lg:grid-cols-16">
              {activeMonth.days.map(({ day, dateStr, matched }) => (
                <div
                  key={dateStr}
                  title={matched ? `${dateStr}: ${matched.type} (${matched.note})` : dateStr}
                  className={`flex h-10 flex-col items-center justify-center border font-mono text-[11px] ${
                    matched
                      ? matched.type === 'vacation' || matched.type === 'temporary_absence'
                        ? 'border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-base)]'
                        : 'border-[#ff4500] bg-[#ff4500]/20 font-bold text-[#ff4500]'
                      : 'border-[var(--line)] bg-[var(--color-base)] text-[var(--color-fg-dim)]'
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleSubmit}
              className="space-y-4 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <p className="lab-mono text-[#ff4500]">
                  {editingId ? 'EDIT CONTEXT EVENT' : 'ADD CONTEXT EVENT'}
                </p>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-fg-dim)] underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="ctx-type" className="lab-mono block text-[var(--color-fg-dim)]">
                  EVENT TYPE
                </label>
                <select
                  id="ctx-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as ContextIntervalType)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2.5 text-sm text-[var(--color-fg)]"
                >
                  {EVENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ctx-meter" className="lab-mono block text-[var(--color-fg-dim)]">
                  METER SCOPE
                </label>
                <select
                  id="ctx-meter"
                  value={meterId}
                  onChange={(e) => setMeterId(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2.5 text-sm text-[var(--color-fg)]"
                >
                  <option value="">All Household Meters</option>
                  {meters.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.utility})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ctx-start" className="lab-mono block text-[var(--color-fg-dim)]">
                    START DATE
                  </label>
                  <input
                    id="ctx-start"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                  />
                </div>
                <div>
                  <label htmlFor="ctx-end" className="lab-mono block text-[var(--color-fg-dim)]">
                    END DATE
                  </label>
                  <input
                    id="ctx-end"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ctx-note" className="lab-mono block text-[var(--color-fg-dim)]">
                  NOTE (OPTIONAL)
                </label>
                <input
                  id="ctx-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Eid family trip or DESCO feeder maintenance"
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                />
              </div>

              {formError && (
                <div role="alert" className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-xs text-[var(--color-fg)]">
                  {formError}
                </div>
              )}

              <SquaredButton type="submit" variant="flame" className="w-full">
                <Plus className="h-4 w-4" />
                <span>{editingId ? 'Save Event Changes' : 'Save Context Interval'}</span>
              </SquaredButton>
            </form>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-7">
              <p className="lab-mono mb-4 text-[var(--color-fg-dim)]">
                LOGGED CONTEXT INTERVALS ({intervals.length})
              </p>
              {intervals.length === 0 ? (
                <EmptyState
                  title="No household context events"
                  description="Add vacations, temporary absences, outages, or maintenance events to contextualize consumption patterns."
                />
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {intervals.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-4 py-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`lab-mono inline-block px-2 py-0.5 text-[10px] ${
                              item.type === 'vacation' || item.type === 'temporary_absence'
                                ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                                : 'bg-[#ff4500] text-white'
                            }`}
                          >
                            {item.type.replace('_', ' ')}
                          </span>
                          <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                            {meterLabel(item.meterId)}
                          </span>
                        </div>
                        <p className="mt-1.5 font-display text-lg font-semibold text-[var(--color-fg)]">
                          {item.startDate} &rarr; {item.endDate}
                        </p>
                        <p className="m-0 text-sm text-[var(--color-fg-dim)]">{item.note}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit interval ${item.startDate}`}
                          onClick={() => startEdit(item)}
                          className="cursor-pointer p-2 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Remove interval"
                          onClick={() => setDeleteTarget(item)}
                          className="cursor-pointer p-2 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Context Event"
        message={`Remove this ${deleteTarget?.type.replace('_', ' ')} event (${deleteTarget?.startDate} to ${deleteTarget?.endDate})?`}
        confirmLabel="Delete Event"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) removeInterval(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </DashboardLayout>
  );
}
