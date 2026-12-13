export function AboutPage() {
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">How It Works &amp; Limitations</h1>
      <p className="text-sm text-slate-600">
        Damini XAI uses an XGBoost anomaly detection model paired with SHAP TreeExplainer to
        highlight unusual daily electricity consumption patterns and explain what drove the score.
      </p>
      <p className="text-sm text-slate-600">
        Results are statistical indicators only and should not be treated as legal or forensic proof.
        Always verify with your utility provider or a licensed technician.
      </p>
    </div>
  );
}
