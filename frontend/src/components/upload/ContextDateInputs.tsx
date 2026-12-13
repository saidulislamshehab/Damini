interface ContextDateInputsProps {
  vacationNote: string;
  onVacationNoteChange: (val: string) => void;
}

export function ContextDateInputs({
  vacationNote,
  onVacationNoteChange,
}: ContextDateInputsProps) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
        Optional Vacation / Outage Dates
      </label>
      <input
        type="text"
        value={vacationNote}
        onChange={(e) => onVacationNoteChange(e.target.value)}
        placeholder="e.g., 2026-11-03 to 2026-11-04 (Family trip)"
        className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
      />
    </div>
  );
}
