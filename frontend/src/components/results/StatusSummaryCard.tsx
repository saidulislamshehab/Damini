import { CheckCircle2, AlertTriangle } from 'lucide-react';
import type { AnalysisResponse } from '../../types/analysis';

export function StatusSummaryCard({ result }: { result: AnalysisResponse }) {
  const isSuspicious = result.status === 'suspicious_pattern_detected';

  return (
    <div
      className={`rounded-2xl border p-5 ${
        isSuspicious ? 'border-rose-200 bg-rose-50' : 'border-emerald-200 bg-emerald-50'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isSuspicious ? (
            <AlertTriangle className="h-6 w-6 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          )}
          <h2 className="text-lg font-semibold text-slate-900">
            {isSuspicious ? 'Suspicious Pattern Detected' : 'Normal Consumption Pattern'}
          </h2>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="rounded-full bg-white px-2.5 py-1 shadow-xs">
            Risk Band: {result.riskBand}
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 shadow-xs">
            Completeness: {result.completenessPercent}%
          </span>
        </div>
      </div>
      <p className="mt-2 text-sm text-slate-700">{result.summaryMessage}</p>
    </div>
  );
}
