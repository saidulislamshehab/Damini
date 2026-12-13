export function AlternativeExplanationsCard({ items }: { items: string[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-slate-900">Legitimate Alternative Causes</h3>
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600">
        {items.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
