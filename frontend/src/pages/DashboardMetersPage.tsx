import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Pencil, Star, ArrowUpRight } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { ConfirmDialog, EmptyState } from '../components/workspace/WorkspaceUi';
import { useWorkspace, type HouseholdMeter } from '../context/workspaceStore';

const UTILITY_OPTIONS = [
  'DESCO',
  'DPDC',
  'BPDB',
  'BREB / Palli Bidyut',
  'NESCO',
  'WZPDCL',
  'Other',
];

export function DashboardMetersPage() {
  const { meters, addMeter, updateMeter, setPrimaryMeter, removeMeter } = useWorkspace();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [meterNumber, setMeterNumber] = useState('');
  const [meterType, setMeterType] = useState<'Prepaid Smart' | 'Postpaid Digital'>('Prepaid Smart');
  const [utility, setUtility] = useState('DESCO');
  const [appliances, setAppliances] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HouseholdMeter | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setLabel('');
    setMeterNumber('');
    setMeterType('Prepaid Smart');
    setUtility('DESCO');
    setAppliances('');
    setIsPrimary(false);
  };

  const startEdit = (m: HouseholdMeter) => {
    setEditingId(m.id);
    setLabel(m.label);
    setMeterNumber(m.meterNumber ?? '');
    setMeterType(m.meterType);
    setUtility(m.utility);
    setAppliances(m.appliances);
    setIsPrimary(Boolean(m.isPrimary));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    const payload = {
      label: label.trim(),
      meterNumber: meterNumber.trim(),
      meterType,
      utility,
      appliances: appliances.trim() || 'Standard household appliances',
      isPrimary,
    };
    if (editingId) {
      updateMeter(editingId, payload);
    } else {
      addMeter(payload);
    }
    resetForm();
  };

  return (
    <DashboardLayout
      eyebrow="ELECTRICITY MANAGEMENT / MY METERS"
      titleLines={[{ text: 'Meters &' }, { text: 'Appliances.', indent: true }]}
      subtitle="Register, edit, and organize your household electricity meters. Utility portal passwords are never requested."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="space-y-4 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <p className="lab-mono text-[#ff4500]">
                {editingId ? 'EDIT METER PROFILE' : 'REGISTER NEW METER'}
              </p>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-fg-dim)] underline hover:text-[var(--color-fg)]"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label htmlFor="m-label" className="lab-mono block text-[var(--color-fg-dim)]">
                METER DISPLAY NAME
              </label>
              <input
                id="m-label"
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Uttara Sector 7 Flat"
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
              />
            </div>

            <div>
              <label htmlFor="m-number" className="lab-mono block text-[var(--color-fg-dim)]">
                METER NUMBER / IDENTIFIER
              </label>
              <input
                id="m-number"
                type="text"
                value={meterNumber}
                onChange={(e) => setMeterNumber(e.target.value)}
                placeholder="e.g., MTR-DHK-4092"
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="m-type" className="lab-mono block text-[var(--color-fg-dim)]">
                  METER TYPE
                </label>
                <select
                  id="m-type"
                  value={meterType}
                  onChange={(e) =>
                    setMeterType(e.target.value as 'Prepaid Smart' | 'Postpaid Digital')
                  }
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                >
                  <option value="Prepaid Smart">Prepaid Smart</option>
                  <option value="Postpaid Digital">Postpaid Digital</option>
                </select>
              </div>
              <div>
                <label htmlFor="m-util" className="lab-mono block text-[var(--color-fg-dim)]">
                  UTILITY PROVIDER
                </label>
                <select
                  id="m-util"
                  value={utility}
                  onChange={(e) => setUtility(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                >
                  {UTILITY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="m-app" className="lab-mono block text-[var(--color-fg-dim)]">
                MAJOR APPLIANCES
              </label>
              <input
                id="m-app"
                type="text"
                value={appliances}
                onChange={(e) => setAppliances(e.target.value)}
                placeholder="e.g., 1.5 Ton AC, Refrigerator, Water Pump"
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-fg)]">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="accent-[#ff4500]"
              />
              <span>Set as primary default meter</span>
            </label>

            <SquaredButton type="submit" variant="flame" className="w-full">
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'Save Meter Changes' : 'Register Meter'}</span>
            </SquaredButton>
          </form>

          <div className="lg:col-span-7">
            {meters.length === 0 ? (
              <EmptyState
                title="No meters registered yet"
                description="Register your household meter on the left to organize reports and track appliance load context."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {meters.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col justify-between border bg-[var(--color-surface)] p-6 ${
                      m.isPrimary ? 'border-[#ff4500]' : 'border-[var(--line)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="lab-mono bg-[var(--color-fg)] px-2 py-0.5 text-[10px] text-[var(--color-base)]">
                            {m.utility}
                          </span>
                          {m.isPrimary && (
                            <span className="lab-mono inline-flex items-center gap-1 bg-[#ff4500] px-2 py-0.5 text-[10px] text-white">
                              <Star className="h-2.5 w-2.5" />
                              PRIMARY
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${m.label}`}
                            onClick={() => startEdit(m)}
                            className="cursor-pointer p-1 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${m.label}`}
                            onClick={() => setDeleteTarget(m)}
                            className="cursor-pointer p-1 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <h2 className="mt-4 font-display text-xl font-semibold text-[var(--color-fg)]">
                        {m.label}
                      </h2>
                      <p className="lab-mono mt-1 text-[10px] text-[var(--color-fg-dim)]">
                        {m.meterType}
                        {m.meterNumber ? ` • ${m.meterNumber}` : ''}
                      </p>
                      <p className="mt-2 text-sm text-[var(--color-fg-dim)]">{m.appliances}</p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                      {!m.isPrimary ? (
                        <button
                          type="button"
                          onClick={() => setPrimaryMeter(m.id)}
                          className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                        >
                          Set Primary
                        </button>
                      ) : (
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#ff4500]">
                          Default Meter
                        </span>
                      )}
                      <Link
                        to={`/dashboard/meters/${m.id}`}
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-fg)] no-underline hover:text-[#ff4500]"
                      >
                        <span>Details</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Household Meter"
        message={`Remove "${deleteTarget?.label}"? Historical analysis reports and context intervals will be preserved.`}
        confirmLabel="Delete Meter"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) removeMeter(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </DashboardLayout>
  );
}
