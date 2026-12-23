export type AnomalyStatus = 'normal' | 'suspicious_pattern_detected';

export type UtilityProvider = 'DESCO' | 'DPDC' | 'BPDB' | 'BREB' | 'NESCO' | 'WZPDCL';

export interface ContextIntervalInput {
  start_date: string;
  end_date: string;
  type: 'vacation' | 'outage';
}

export interface AutoFetchAnalyzeRequest {
  source: 'auto_fetch';
  provider: UtilityProvider;
  meter_id: string;
  context_intervals: ContextIntervalInput[];
}

export interface HealthStatusResponse {
  status: 'ok';
  mode: 'mock' | 'live';
  model_version: string;
  expected_window_days: number;
  postgres_connected?: boolean;
  postgres_database?: string | null;
  postgres_tables?: number;
  ai_gateway_configured?: boolean;
}

export interface SampleProfileMeta {
  id: string;
  label: string;
  description: string;
  classification: 'normal' | 'suspicious';
}

export interface BackendSuspiciousInterval {
  start_date: string;
  end_date: string;
  reason: string;
  shap_impact: number;
}

export interface BackendTopFactor {
  feature: string;
  label: string;
  direction: 'increases_suspicion' | 'decreases_suspicion';
  impact: number;
}

export interface BackendTimeSeriesPoint {
  date: string;
  kwh: number | null;
  is_missing: boolean;
  is_flagged: boolean;
}

export interface BackendAnalysisResponse {
  analysis_id: string;
  model_version: string;
  classification: 'normal' | 'suspicious';
  anomaly_score: number;
  risk_band: 'low' | 'moderate' | 'high';
  is_calibrated: boolean;
  data_completeness_pct: number;
  summary: string;
  suspicious_intervals: BackendSuspiciousInterval[];
  top_factors: BackendTopFactor[];
  alternative_explanations: string[];
  verification_steps: string[];
  time_series: BackendTimeSeriesPoint[];
}

export interface BackendErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface DailyConsumptionPoint {
  date: string;
  kwh: number;
  baselineKwh?: number;
  isSuspicious?: boolean;
  isMissing?: boolean;
  contextType?: 'vacation' | 'outage';
}

export interface XaiFactor {
  id: string;
  title: string;
  description: string;
  impactDirection: 'increases_risk' | 'decreases_risk';
}

export interface AnalysisResponse {
  analysisId?: string;
  modelVersion?: string;
  anomalyScore?: number;
  isCalibrated?: boolean;
  status: AnomalyStatus;
  riskBand: 'Low' | 'Moderate' | 'Elevated';
  completenessPercent: number;
  summaryMessage: string;
  suspiciousIntervals?: BackendSuspiciousInterval[];
  series: DailyConsumptionPoint[];
  topFactors: XaiFactor[];
  alternativeExplanations: string[];
  verificationSteps: string[];
}

export interface BillAnalyzeRequest {
  months: number[];
  month_labels?: string[];
}

export interface BillSampleProfile {
  key: 'normal' | 'suspicious' | 'faulty';
  label: string;
  description: string;
  months: number[];
}

export interface BillChartData {
  months: string[];
  values: number[];
  peer_reference: number[];
}

export interface BillRuleNote {
  code: string;
  text: string;
  source: 'rule';
}

export interface BillAnalysisResponse {
  mode: 'xgboost_shap';
  classification: 'normal' | 'suspicious';
  risk_band: 'low' | 'moderate' | 'high';
  is_calibrated: boolean;
  summary: string;
  top_factors: BackendTopFactor[];
  rule_notes: BillRuleNote[];
  chart: BillChartData;
  alternative_explanations: string[];
  verification_steps: string[];
  disclaimer: string;
}

export interface PeerBandInfo {
  band_index: number;
  label: string;
  min_kwh: number;
  max_kwh: number | null;
  mean_kwh: number;
  monthly_profile: number[];
}

export interface PeerBenchmarksResponse {
  model_version: string;
  source_dataset: string;
  band_count: number;
  edges: number[];
  bands: PeerBandInfo[];
  disclaimer: string;
}

export interface PeerFeatureMetric {
  feature:
    | 'vs_peer_level'
    | 'vs_peer_last3'
    | 'drop_minus_peer_drop'
    | 'peer_corr'
    | 'peer_gap';
  title: string;
  value: number;
  formatted_value: string;
  interpretation: string;
  status: 'aligned' | 'watch' | 'divergent';
}

export interface PeerCompareResponse {
  model_version: string;
  matched_band: PeerBandInfo;
  household_mean_kwh: number;
  household_total_kwh: number;
  peer_total_kwh: number;
  chart: BillChartData;
  peer_metrics: PeerFeatureMetric[];
  summary: string;
  disclaimer: string;
}
