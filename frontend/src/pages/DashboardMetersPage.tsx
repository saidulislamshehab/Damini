import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { SquaredButton } from '../components/landing/SquaredButton';
import { useWorkspace } from '../context/workspaceStore';

export function DashboardMetersPage() {
  const { meters, addMeter, removeMeter } = useWorkspace();
  const [label, setLabel] = useState('');
  const [meterType, setMeterType] = useState<'Prepaid Smart' | 'Postpaid Digital'>('Prepaid Smart');
  const [utility, setUtility] = useState('DESCO');
  const [appliances, setAppliances] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    addMeter({
      label: label.trim(),
      meterType,
      utility,
      appliances: appliances.trim() || 'Standard household appliances',
    });
    setLabel('');
    setAppliances('');
  };

  return (
    <DashboardLayout
      eyebrow="WORKSPACE / HOUSEHOLD METERS"
      titleLines={[{ text: 'Meters &' }, { text: 'Appliances.', indent: true }]}
      subtitle="Keep notes on household meter types and major appliances (such as inverter ACs or water pumps) to interpret seasonal kWh shifts accurately."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="space-y-4 border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-5"
          >
            <p className="lab-mono text-[#ff4500]">ADD HOUSEHOLD PROFILE</p>
            <div>
              <label htmlFor="m-label" className="lab-mono block text-[var(--color-fg-dim)]">
                HOUSEHOLD LABEL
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
                  DISTRIBUTION COMPANY
                </label>
                <select
                  id="m-util"
                  value={utility}
                  onChange={(e) => setUtility(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-base)] px-3 py-2 text-sm text-[var(--color-fg)]"
                >
                  <option value="DESCO">DESCO</option>
                  <option value="DPDC">DPDC</option>
                  <option value="BPDB">BPDB</option>
                  <option value="BREB">BREB</option>
                  <option value="NESCO">NESCO</option>
                  <option value="WZPDCL">WZPDCL</option>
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

            <SquaredButton type="submit" variant="flame" className="w-full">
              <Plus className="h-4 w-4" />
              <span>Add Household Profile</span>
            </SquaredButton>
          </form>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {meters.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between border border-[var(--line)] bg-[var(--color-surface)] p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="lab-mono bg-[var(--color-fg)] px-2.5 py-1 text-[10px] text-[var(--color-base)]">
                      {m.utility} &bull; {m.meterType}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${m.label}`}
                      onClick={() => removeMeter(m.id)}
                      className="cursor-pointer p-1 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <h2 className="mt-4 font-display text-xl font-semibold text-[var(--color-fg)]">
                    {m.label}
                  </h2>
                  <p className="mt-2 text-sm text-[var(--color-fg-dim)]">{m.appliances}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
