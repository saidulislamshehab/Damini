import type { AnalysisResponse } from '../types/analysis';

export type SampleProfileKey = 'normal' | 'suspicious_drop' | 'vacation_fp';

export const SAMPLE_RESPONSES: Record<SampleProfileKey, AnalysisResponse> = {
  normal: {
    status: 'normal',
    riskBand: 'Low',
    completenessPercent: 100,
    summaryMessage: 'Your daily electricity consumption aligns with typical household patterns.',
    series: [
      { date: '2026-11-01', kwh: 12.4, baselineKwh: 12.1 },
      { date: '2026-11-02', kwh: 11.8, baselineKwh: 12.0 },
      { date: '2026-11-03', kwh: 12.9, baselineKwh: 12.3 },
      { date: '2026-11-04', kwh: 12.2, baselineKwh: 12.2 },
    ],
    topFactors: [
      {
        id: 'f1',
        title: 'Consistent daily baseline',
        description: 'Daily usage stayed within ±10% of your rolling household average.',
        impactDirection: 'decreases_risk',
      },
    ],
    alternativeExplanations: [
      'Minor day-to-day variations are normal due to weather or appliance usage.',
    ],
    verificationSteps: [
      'No action needed. Continue monitoring your monthly utility statements.',
    ],
  },
  suspicious_drop: {
    status: 'suspicious_pattern_detected',
    riskBand: 'Elevated',
    completenessPercent: 96,
    summaryMessage: 'A statistically unusual consumption shift was detected between Nov 3 and Nov 4.',
    series: [
      { date: '2026-11-01', kwh: 14.2, baselineKwh: 13.8 },
      { date: '2026-11-02', kwh: 13.9, baselineKwh: 13.8 },
      { date: '2026-11-03', kwh: 3.1, baselineKwh: 13.7, isSuspicious: true },
      { date: '2026-11-04', kwh: 2.8, baselineKwh: 13.9, isSuspicious: true },
    ],
    topFactors: [
      {
        id: 'f1',
        title: 'Sudden multi-day consumption drop',
        description: 'Recorded kWh dropped by over 75% compared to the prior 7-day average.',
        impactDirection: 'increases_risk',
      },
    ],
    alternativeExplanations: [
      'Unrecorded household vacation or extended absence.',
      'Prolonged local power outage or meter communication drop.',
    ],
    verificationSteps: [
      'Check if your household was away or experienced a local outage on those dates.',
      'Inspect your meter display for error codes or loose connections without opening the seal.',
      'Contact your utility provider if the reading does not match your meter.',
    ],
  },
  vacation_fp: {
    status: 'normal',
    riskBand: 'Low',
    completenessPercent: 100,
    summaryMessage: 'Low consumption during Nov 3–4 is explained by your marked vacation dates.',
    series: [
      { date: '2026-11-01', kwh: 13.5, baselineKwh: 13.2 },
      { date: '2026-11-02', kwh: 13.1, baselineKwh: 13.2 },
      { date: '2026-11-03', kwh: 1.9, baselineKwh: 13.0, contextType: 'vacation' },
      { date: '2026-11-04', kwh: 1.8, baselineKwh: 13.1, contextType: 'vacation' },
    ],
    topFactors: [
      {
        id: 'f1',
        title: 'Marked vacation context',
        description: 'Low usage aligns with the vacation dates you provided.',
        impactDirection: 'decreases_risk',
      },
    ],
    alternativeExplanations: [
      'Refrigerator and standby appliances account for the minimal baseline load.',
    ],
    verificationSteps: [
      'No action needed. Your consumption matches your reported schedule.',
    ],
  },
};
