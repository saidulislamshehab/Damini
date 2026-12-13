import { useState, type FormEvent } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { useWorkspace } from '../context/workspaceStore';

export function DashboardCalendarPage() {
  const { intervals, addInterval, removeInterval } = useWorkspace();
  const [type, setType] = useState<'vacation' | 'outage'>('vacation');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [note, setNote] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) return;
    addInterval({
      type,
      startDate,
      endDate,
      note: note.trim() || (type === 'vacation' ? 'Household travel' : 'Power outage'),
    });
    setStartDate('');
    setEndDate('');
    setNote('');
  };

  return (
    <DashboardLayout
      eyebrow="WORKSPACE / VACATIONS & OUTAGES"
      titleLines={[{ text: 'Household' }, { text: 'Context Calendar.', indent: true }]}
      subtitle="Log known family vacations or Bangladesh load-shedding outages so low-usage days are contextualized rather than treated as unexplained anomalies."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="space-y-4 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-5"
          >
            <p className="lab-mono text-[#ff4500]">ADD CONTEXT INTERVAL</p>
            <div>
              <label htmlFor="ctx-type" className="lab-mono block text-[var(--color-fg-dim)]">
                EVENT TYPE
              </label>
              <select
                id="ctx-type"
                value={type}
                onChange={(e) => setType(e.target.value as 'vacation' | 'outage')}
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2.5 text-sm text-[var(--color-fg)]"
              >
                <option value="vacation">Household Vacation / Travel</option>
                <option value="outage">Power Outage / Load Shedding</option>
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

            <SquaredButton type="submit" variant="flame" className="w-full">
              <Plus className="h-4 w-4" />
              <span>Save Context Interval</span>
            </SquaredButton>
          </form>

          <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-7">
            <p className="lab-mono mb-4 text-[var(--color-fg-dim)]">
              LOGGED CONTEXT INTERVALS ({intervals.length})
            </p>
            <div className="divide-y divide-[var(--line)]">
              {intervals.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <span
                      className={`lab-mono inline-block px-2 py-0.5 text-[10px] ${
                        item.type === 'vacation'
                          ? 'bg-[var(--color-fg)] text-[var(--color-base)]'
                          : 'bg-[#ff4500] text-white'
                      }`}
                    >
                      {item.type}
                    </span>
                    <p className="mt-1.5 font-display text-lg font-semibold text-[var(--color-fg)]">
                      {item.startDate} &rarr; {item.endDate}
                    </p>
                    <p className="m-0 text-sm text-[var(--color-fg-dim)]">{item.note}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove interval"
                    onClick={() => removeInterval(item.id)}
                    className="cursor-pointer p-2 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
