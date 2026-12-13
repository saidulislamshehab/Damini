import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { DailyConsumptionPoint } from '../../types/analysis';

export function ConsumptionChart({ data }: { data: DailyConsumptionPoint[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-sm font-semibold text-slate-900">Daily Electricity Consumption (kWh)</h3>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="date" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Area
              type="monotone"
              dataKey="kwh"
              stroke="#059669"
              fill="#d1fae5"
              strokeWidth={2}
              name="Recorded kWh"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
