import { useState } from 'react';
import { DisclaimerBanner } from '../components/upload/DisclaimerBanner';
import { UploadPanel } from '../components/upload/UploadPanel';
import { AnalysisResults } from '../components/results/AnalysisResults';
import { analyzeSampleProfile } from '../services/api';
import type { AnalysisResponse } from '../types/analysis';
import type { SampleProfileKey } from '../mocks/sampleResponses';

export function AnalyzePage() {
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAnalyze = async (profile: SampleProfileKey) => {
    setIsLoading(true);
    try {
      const data = await analyzeSampleProfile(profile);
      setResult(data);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <DisclaimerBanner />
      <UploadPanel onAnalyze={handleAnalyze} isLoading={isLoading} />
      {result && <AnalysisResults result={result} />}
    </div>
  );
}
