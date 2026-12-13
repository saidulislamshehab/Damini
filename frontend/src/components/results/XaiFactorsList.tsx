import type { XaiFactor } from '../../types/analysis';

export function XaiFactorsList({ factors }: { factors: XaiFactor[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-slate-900">Top SHAP Explanation Factors</h3>
      <ul className="space-y-3">
        {factors.map((f) => (
          <li key={f.id} className="rounded-xl bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-900">{f.title}</p>
            <p className="mt-0.5 text-xs text-slate-600">{f.description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
