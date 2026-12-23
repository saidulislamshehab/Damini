import type { ShowcaseScenario } from '../data/landingData';
import type { BillAnalysisResponse } from '../types/analysis';

/**
 * Convert a live 12-month XGBoost + SHAP BillAnalysisResponse into a ShowcaseScenario
 * so it can be persisted in WorkspaceContext/Postgres and inspected across Reports,
 * Safe Verification, and Peer Benchmarks.
 */
export function billAnalysisToScenario(
  result: BillAnalysisResponse,
  sourceLabel: string
): ShowcaseScenario {
  const values = result.chart.values;
  const peers = result.chart.peer_reference;
  const labels = result.chart.months;
  const totalKwh = values.reduce((sum, v) => sum + v, 0);
  const meanKwh = values.length > 0 ? totalKwh / values.length : 0;

  const flaggedLabels: string[] = [];
  const series = values.map((kwh, idx) => {
    const baseline = peers[idx] ?? Number(meanKwh.toFixed(1));
    const isDrop = meanKwh > 0 && kwh < meanKwh * 0.55;
    const isZero = kwh === 0;
    const flagged = result.classification === 'suspicious' && (isDrop || isZero);
    if (flagged) flaggedLabels.push(labels[idx] ?? `M${idx + 1}`);
    return {
      date: labels[idx] ?? `M${idx + 1}`,
      kwh: Number(kwh.toFixed(2)),
      baseline: Number(baseline.toFixed(1)),
      flagged,
    };
  });

  const maxImpact = Math.max(
    ...result.top_factors.map((f) => Math.abs(f.impact)),
    0.01
  );

  const factors =
    result.top_factors.length > 0
      ? result.top_factors.map((f) => ({
          label: f.label,
          detail: `SHAP feature: ${f.feature} (${f.direction === 'increases_suspicion' ? '+' : '-'}${Math.abs(f.impact).toFixed(3)})`,
          direction: (f.direction === 'increases_suspicion' ? 'up' : 'down') as 'up' | 'down',
          relativeWeight: Math.max(20, Math.min(100, Math.round((Math.abs(f.impact) / maxImpact) * 100))),
        }))
      : [
          {
            label: 'Consumption aligned with 12-month baseline & peers',
            detail: 'No strong anomaly driver exceeded the model risk threshold.',
            direction: 'down' as const,
            relativeWeight: 25,
          },
        ];

  const flaggedWindow =
    flaggedLabels.length > 0
      ? flaggedLabels.length === 1
        ? flaggedLabels[0]
        : `${flaggedLabels[0]} – ${flaggedLabels[flaggedLabels.length - 1]}`
      : result.classification === 'suspicious'
      ? '12-month billing trend'
      : 'None flagged';

  return {
    id: result.classification === 'suspicious' ? 'drop' : 'normal',
    label: sourceLabel,
    statusLabel:
      result.classification === 'suspicious'
        ? 'Suspicious Pattern Detected'
        : 'Normal Consumption Pattern',
    statusTone: result.classification === 'suspicious' ? 'caution' : 'normal',
    assessmentNote: `Live 12-Month XGBoost + SHAP (Risk Band: ${result.risk_band.toUpperCase()})`,
    completenessPct: '100%',
    monthlyTotalKwh: `${totalKwh.toFixed(1)} kWh (12 mo)`,
    dailyAverageKwh: `${meanKwh.toFixed(1)} kWh/mo`,
    flaggedWindow,
    summary: result.summary,
    series,
    factors,
    alternatives: result.alternative_explanations,
    verificationSteps: result.verification_steps,
  };
}
