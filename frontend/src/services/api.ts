import type { AnalysisResponse } from '../types/analysis';
import { SAMPLE_RESPONSES, type SampleProfileKey } from '../mocks/sampleResponses';

const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === 'true';

export async function analyzeSampleProfile(profile: SampleProfileKey): Promise<AnalysisResponse> {
  if (USE_MOCK_API) {
    return Promise.resolve(SAMPLE_RESPONSES[profile]);
  }
  throw new Error('Backend API integration is not configured yet.');
}
