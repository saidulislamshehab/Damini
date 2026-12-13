import { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { MeterSimultaneousFeed } from '../../lib/neonApi';
import { useTheme } from '../../context/themeStore';

interface MultiMeterOverlayChartProps {
  feeds: MeterSimultaneousFeed[];
}

export function MultiMeterOverlayChart({ feeds }: MultiMeterOverlayChartProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const seriesColors = isDark
    ? ['#eeece7', '#ff4500', '#22c55e', '#3b82f6', '#c084fc']
    : ['#141412', '#ff4500', '#15803d', '#2563eb', '#9333ea'];

  const mergedRows = useMemo(() => {
    const byDate = new Map<string, Record<string, string | number>>();

    for (const feed of feeds) {
      for (const pt of feed.scenario.series) {
        const existing = byDate.get(pt.date) ?? { date: pt.date };
        existing[feed.meterId] = pt.kwh;
        byDate.set(pt.date, existing);
      }
    }

    return Array.from(byDate.values()).sort((a, b) =>
      String(a.date).localeCompare(String(b.date))
    );
  }, [feeds]);

  if (feeds.length === 0 || mergedRows.length === 0) {
    return null;
  }

  return (
    <div className="border border-[var(--line)] bg-[var(--color-surface)] p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
        <div>
          <p className="lab-mono text-[#ff4500]">SIMULTANEOUS MULTI-METER OVERLAY</p>
          <h3 className="mt-1 font-display text-xl font-semibold text-[var(--color-fg)]">
            Daily kWh Across {feeds.length} Household Meters
          </h3>
        </div>
        <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
          PARALLEL FASTAPI + CONTEXT INTERVAL SCORING
        </span>
      </div>

      <div className="mt-5 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={mergedRows} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
            <CartesianGrid
              stroke={isDark ? 'rgba(238,236,231,0.08)' : 'rgba(20,20,18,0.08)'}
              vertical={false}
            />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: isDark ? '#a1a69b' : '#686560' }}
              tickFormatter={(val: string) => val.slice(5)}
            />
            <YAxis
              tick={{ fontSize: 10, fill: isDark ? '#a1a69b' : '#686560' }}
              unit=" kWh"
            />
            <Tooltip
              contentStyle={{
                backgroundColor: isDark ? '#0b0c0a' : '#141412',
                border: isDark ? '1px solid rgba(255,255,255,0.16)' : 'none',
                color: '#f5f3f0',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            {feeds.map((feed, idx) => (
              <Line
                key={feed.meterId}
                type="monotone"
                dataKey={feed.meterId}
                name={`${feed.label} (${feed.utility})`}
                stroke={seriesColors[idx % seriesColors.length]}
                strokeWidth={2.2}
                dot={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
