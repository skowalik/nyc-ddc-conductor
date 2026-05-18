'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, AlertCircle, CheckCircle, Activity, Building2, Zap, AlertTriangle } from 'lucide-react';
import type { Stats } from '@/types';

interface KpiCardsProps { stats: Stats; }

export function KpiCards({ stats }: KpiCardsProps) {
  const baseCards = [
    { title: 'Total Golden Risks', value: stats.total_golden, icon: CheckCircle, color: 'text-green-500' },
    { title: 'Pending SME Review', value: stats.pending_review, icon: AlertCircle, color: 'text-yellow-500' },
    { title: '7-Day Accuracy', value: `${(stats.avg_accuracy * 100).toFixed(1)}%`, icon: TrendingUp, color: 'text-blue-500' },
    { title: 'Active Workflows', value: stats.total_v1, icon: Activity, color: 'text-purple-500' },
  ];
  const forecastCards = stats.total_projects != null ? [
    { title: 'Total Projects', value: stats.total_projects, icon: Building2, color: 'text-sky-500' },
    { title: 'Forecasted Risks', value: stats.total_forecasted ?? 0, icon: Zap, color: 'text-orange-500' },
    { title: 'High-Severity Forecasts', value: stats.high_severity_forecasts ?? 0, icon: AlertTriangle, color: 'text-red-500' },
  ] : [];
  const cards = [...baseCards, ...forecastCards];
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <Icon className={`w-4 h-4 ${card.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{card.value}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
