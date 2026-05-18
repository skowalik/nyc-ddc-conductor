'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import type { Stats } from '@/types';

const COLORS: Record<string, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#94a3b8',
};

interface ForecastSeverityChartProps { stats: Stats; }

export function ForecastSeverityChart({ stats }: ForecastSeverityChartProps) {
  if (!stats.forecast_by_severity?.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Forecasted Risks by Severity</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie data={stats.forecast_by_severity} dataKey="count" nameKey="severity" cx="50%" cy="50%" outerRadius={80} label={(props: { payload?: { severity?: string; count?: number } }) => {
              const p = props.payload;
              return p ? `${p.severity}: ${p.count}` : '';
            }}>
              {stats.forecast_by_severity.map((entry) => (
                <Cell key={entry.severity} fill={COLORS[entry.severity] ?? '#94a3b8'} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '0.5rem' }} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
