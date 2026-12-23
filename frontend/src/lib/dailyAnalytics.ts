import type { ContextInterval } from '../context/workspaceStore';
import type { ShowcasePoint } from '../data/landingData';

export interface DailyMetricsRow {
  date: string;
  kwh: number;
  baseline: number;
  deltaKwh: number;
  deltaPct: number;
  rolling7d: number;
  cumulativeKwh: number;
  cumulativeBaseline: number;
  dayOfWeek: string;
  status: 'normal' | 'flagged' | 'vacation' | 'outage';
}

export interface WeekdaySummary {
  day: string;
  avgKwh: number;
  count: number;
}

export interface DailyAnalyticsSummary {
  rows: DailyMetricsRow[];
  weekdayBreakdown: WeekdaySummary[];
  totalKwh: number;
  avgDailyKwh: number;
  peakDay: DailyMetricsRow | null;
  lowestDay: DailyMetricsRow | null;
  flaggedCount: number;
  estimatedEnergyChargeBdt: number;
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAY_ORDER = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;

/**
 * Illustrative Bangladesh domestic LT-A residential energy-charge estimator (BDT).
 * Excludes VAT, demand charge, and meter rent; strictly an educational estimate.
 */
export function estimateDomesticSlabBdt(totalKwh: number): number {
  const kwh = Math.max(0, totalKwh);
  const slabs: Array<{ limit: number; rate: number }> = [
    { limit: 75, rate: 5.26 },
    { limit: 125, rate: 7.2 },
    { limit: 100, rate: 7.59 },
    { limit: 100, rate: 8.02 },
    { limit: 200, rate: 12.67 },
    { limit: Number.POSITIVE_INFINITY, rate: 14.61 },
  ];

  let remaining = kwh;
  let charge = 0;
  for (const slab of slabs) {
    if (remaining <= 0) break;
    const units = Math.min(remaining, slab.limit);
    charge += units * slab.rate;
    remaining -= units;
  }
  return Math.round(charge);
}

function resolveDayContext(
  isoDate: string,
  intervals: ContextInterval[]
): 'vacation' | 'outage' | null {
  for (const item of intervals) {
    if (item.startDate <= isoDate && isoDate <= item.endDate) {
      return item.type === 'vacation' || item.type === 'temporary_absence'
        ? 'vacation'
        : 'outage';
    }
  }
  return null;
}

export function computeDailyMetrics(
  series: ShowcasePoint[],
  intervals: ContextInterval[] = []
): DailyAnalyticsSummary {
  let cumulativeKwh = 0;
  let cumulativeBaseline = 0;
  const rollingWindow: number[] = [];
  const weekdayTotals = new Map<string, { sum: number; count: number }>();

  for (const name of WEEKDAY_ORDER) {
    weekdayTotals.set(name, { sum: 0, count: 0 });
  }

  const rows: DailyMetricsRow[] = series.map((point) => {
    const kwh = Number(point.kwh ?? 0);
    const baseline = Number(point.baseline ?? kwh);
    const deltaKwh = Number((kwh - baseline).toFixed(2));
    const deltaPct = baseline > 0 ? Number((((kwh - baseline) / baseline) * 100).toFixed(1)) : 0;

    rollingWindow.push(kwh);
    if (rollingWindow.length > 7) {
      rollingWindow.shift();
    }
    const rolling7d = Number(
      (rollingWindow.reduce((sum, val) => sum + val, 0) / rollingWindow.length).toFixed(2)
    );

    cumulativeKwh = Number((cumulativeKwh + kwh).toFixed(2));
    cumulativeBaseline = Number((cumulativeBaseline + baseline).toFixed(2));

    const parsedDate = new Date(`${point.date}T00:00:00Z`);
    const dayOfWeek = Number.isNaN(parsedDate.getTime())
      ? 'Day'
      : WEEKDAY_NAMES[parsedDate.getUTCDay()];

    if (weekdayTotals.has(dayOfWeek)) {
      const entry = weekdayTotals.get(dayOfWeek)!;
      entry.sum += kwh;
      entry.count += 1;
    }

    const calendarCtx = resolveDayContext(point.date, intervals) ?? point.context ?? null;
    const status: DailyMetricsRow['status'] = point.flagged
      ? 'flagged'
      : calendarCtx === 'vacation'
        ? 'vacation'
        : calendarCtx === 'outage'
          ? 'outage'
          : 'normal';

    return {
      date: point.date,
      kwh,
      baseline,
      deltaKwh,
      deltaPct,
      rolling7d,
      cumulativeKwh,
      cumulativeBaseline,
      dayOfWeek,
      status,
    };
  });

  const totalKwh = Number(rows.reduce((sum, r) => sum + r.kwh, 0).toFixed(2));
  const avgDailyKwh = rows.length > 0 ? Number((totalKwh / rows.length).toFixed(2)) : 0;

  let peakDay: DailyMetricsRow | null = null;
  let lowestDay: DailyMetricsRow | null = null;
  let flaggedCount = 0;

  for (const row of rows) {
    if (row.status === 'flagged') flaggedCount += 1;
    if (!peakDay || row.kwh > peakDay.kwh) peakDay = row;
    if (!lowestDay || row.kwh < lowestDay.kwh) lowestDay = row;
  }

  const weekdayBreakdown: WeekdaySummary[] = WEEKDAY_ORDER.map((day) => {
    const entry = weekdayTotals.get(day)!;
    return {
      day,
      avgKwh: entry.count > 0 ? Number((entry.sum / entry.count).toFixed(2)) : 0,
      count: entry.count,
    };
  });

  return {
    rows,
    weekdayBreakdown,
    totalKwh,
    avgDailyKwh,
    peakDay,
    lowestDay,
    flaggedCount,
    estimatedEnergyChargeBdt: estimateDomesticSlabBdt(totalKwh),
  };
}

export function buildDailyCsvContent(rows: DailyMetricsRow[]): string {
  const header = 'date,day_of_week,kwh,baseline_kwh,rolling_7d_kwh,cumulative_kwh,delta_pct,status';
  const body = rows.map(
    (r) =>
      `${r.date},${r.dayOfWeek},${r.kwh},${r.baseline},${r.rolling7d},${r.cumulativeKwh},${r.deltaPct},${r.status}`
  );
  return [header, ...body].join('\n');
}
