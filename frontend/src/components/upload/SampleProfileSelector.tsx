import type { SampleProfileKey } from '../../mocks/sampleResponses';

interface SampleProfileSelectorProps {
  selected: SampleProfileKey;
  onChange: (profile: SampleProfileKey) => void;
}

const PROFILES: { key: SampleProfileKey; label: string }[] = [
  { key: 'normal', label: 'Normal Household' },
  { key: 'suspicious_drop', label: 'Suspicious Drop' },
  { key: 'vacation_fp', label: 'Vacation (Explained)' },
];

export function SampleProfileSelector({ selected, onChange }: SampleProfileSelectorProps) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Or try a sample profile
      </p>
      <div className="flex flex-wrap gap-2">
        {PROFILES.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => onChange(p.key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              selected === p.key
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
