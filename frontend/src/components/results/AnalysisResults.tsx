import type { AnalysisResponse } from '../../types/analysis';
import { StatusSummaryCard } from './StatusSummaryCard';
import { ConsumptionChart } from './ConsumptionChart';
import { XaiFactorsList } from './XaiFactorsList';
import { AlternativeExplanationsCard } from './AlternativeExplanationsCard';
import { VerificationChecklist } from './VerificationChecklist';

export function AnalysisResults({ result }: { result: AnalysisResponse }) {
  return (
    <div className="space-y-6">
      <StatusSummaryCard result={result} />
      <ConsumptionChart data={result.series} />
      <div className="grid gap-6 md:grid-cols-2">
        <XaiFactorsList factors={result.topFactors} />
        <div className="space-y-6">
          <AlternativeExplanationsCard items={result.alternativeExplanations} />
          <VerificationChecklist steps={result.verificationSteps} />
        </div>
      </div>
    </div>
  );
}
