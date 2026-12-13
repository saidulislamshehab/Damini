export function VerificationChecklist({ steps }: { steps: string[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-slate-900">Safe Verification Steps</h3>
      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
        {steps.map((step, idx) => (
          <li key={idx}>{step}</li>
        ))}
      </ol>
    </div>
  );
}
