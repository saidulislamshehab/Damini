import { useState } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { BANGLADESH_UTILITIES } from '../data/landingData';

const CHECKLIST_STEPS = [
  {
    id: 'v1',
    title: 'Cross-check vacation & outage dates',
    detail:
      'Verify whether any sharp drop or zero-usage streak matches household travel or local feeder load shedding.',
  },
  {
    id: 'v2',
    title: 'Compare meter LCD reading with your utility bill',
    detail:
      'Read the cumulative kWh register directly from your visible meter display without touching or breaking any official seal.',
  },
  {
    id: 'v3',
    title: 'Perform a safe main-breaker standby observation',
    detail:
      'Switch off your household main breaker briefly and confirm whether the meter indicator stops advancing. Hire a licensed electrician if wiring faults are suspected.',
  },
  {
    id: 'v4',
    title: 'Review seasonal appliances & tariff slab jumps',
    detail:
      'Check if continuous air conditioner, electric geyser, or water pump usage pushed monthly totals into a higher residential tariff slab.',
  },
  {
    id: 'v5',
    title: 'Request an official utility inspection when unresolved',
    detail:
      'Bring your printed Damini summary and monthly statements to your local distribution office for formal physical testing.',
  },
] as const;

export function DashboardVerificationPage() {
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const toggle = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <DashboardLayout
      eyebrow="WORKSPACE / SAFE VERIFICATION"
      titleLines={[{ text: 'Safe Consumer' }, { text: 'Verification.', indent: true }]}
      subtitle="Step-by-step physical checks any household can follow safely without opening meter seals or making unverified accusations."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-10 lg:grid-cols-12">
          <div className="divide-y divide-[var(--line)] border border-[var(--line)] bg-[var(--color-surface)] lg:col-span-7">
            {CHECKLIST_STEPS.map((step) => {
              const isDone = Boolean(checked[step.id]);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => toggle(step.id)}
                  className="flex w-full cursor-pointer items-start gap-4 p-6 text-left transition-colors hover:bg-[var(--color-raise)]"
                >
                  {isDone ? (
                    <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-[#ff4500]" />
                  ) : (
                    <Square className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-fg-dim)]" />
                  )}
                  <div>
                    <p
                      className={`font-display text-lg font-semibold ${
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

          <div className="space-y-6 lg:col-span-5">
            <div className="border border-[var(--line)] bg-[#0c0c0b] p-7 text-[#eeece7]">
              <p className="lab-mono text-[#ff4500]">SAFETY REMINDER</p>
              <p className="mt-3 text-sm leading-relaxed text-[#9a9791]">
                Never break, open, or modify a utility meter seal or climb external distribution
                poles. Only authorized utility engineers may inspect sealed meter hardware.
              </p>
            </div>

            <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6">
              <p className="lab-mono mb-4 text-[var(--color-fg-dim)]">
                BANGLADESH DISTRIBUTION ORGANIZATIONS (NO AFFILIATION)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {BANGLADESH_UTILITIES.map((u) => (
                  <div key={u.abbr} className="border border-[var(--line)] bg-[var(--color-base)] p-3">
                    <p className="font-display text-base font-bold">{u.abbr}</p>
                    <p className="mt-0.5 text-xs text-[var(--color-fg-dim)]">{u.name}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
