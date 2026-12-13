export type AnomalyStatus = 'normal' | 'suspicious_pattern_detected';

export interface DailyConsumptionPoint {
  date: string;
  kwh: number;
  baselineKwh?: number;
  isSuspicious?: boolean;
  contextType?: 'vacation' | 'outage';
}

export interface XaiFactor {
  id: string;
  title: string;
  description: string;
  impactDirection: 'increases_risk' | 'decreases_risk';
}

export interface AnalysisResponse {
  status: AnomalyStatus;
  riskBand: 'Low' | 'Moderate' | 'Elevated';
  completenessPercent: number;
  summaryMessage: string;
  series: DailyConsumptionPoint[];
  topFactors: XaiFactor[];
  alternativeExplanations: string[];
  verificationSteps: string[];
}
